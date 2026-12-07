import { useCallback, useEffect, useRef, useState } from "react";
import type {
  AssistantAction,
  AssistantState,
  ChatMessage,
  DailyTask,
  KayaPreferences,
  QuickNote,
} from "../types";
import {
  PcmStreamPlayer,
  blobToBase64,
  computeRmsLevel,
  downsampleTo16kHz,
  float32ToPcm16Base64,
} from "../utils/audio";

interface UseKayaVoiceOptions {
  preferences: KayaPreferences;
  messages: ChatMessage[];
  tasks: DailyTask[];
  notes: QuickNote[];
  onAddMessages: (newMsgs: ChatMessage[]) => void;
  onExecuteActions: (actions: AssistantAction[]) => string[];
  onError: (msg: string | null) => void;
}

export function useKayaVoice({
  preferences,
  messages,
  tasks,
  notes,
  onAddMessages,
  onExecuteActions,
  onError,
}: UseKayaVoiceOptions) {
  const [assistantState, setAssistantState] = useState<AssistantState>("idle");
  const [isLiveActive, setIsLiveActive] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [liveUserTranscript, setLiveUserTranscript] = useState("");
  const [liveKayaTranscript, setLiveKayaTranscript] = useState("");
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(
    null
  );

  // Refs to prevent stale closures in WebSocket / audio callbacks
  const audioLevelRef = useRef(0);
  const isMutedRef = useRef(false);
  const wsRef = useRef<WebSocket | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const pcmPlayerRef = useRef<PcmStreamPlayer | null>(null);
  const wavAudioRef = useRef<HTMLAudioElement | null>(null);
  const wavAnimFrameRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);

  const pendingUserTranscriptRef = useRef("");
  const pendingKayaTranscriptRef = useRef("");
  const pendingActionsSummaryRef = useRef<string[]>([]);

  const latestPropsRef = useRef({
    preferences,
    messages,
    tasks,
    notes,
    onAddMessages,
    onExecuteActions,
    onError,
  });

  useEffect(() => {
    latestPropsRef.current = {
      preferences,
      messages,
      tasks,
      notes,
      onAddMessages,
      onExecuteActions,
      onError,
    };
  }, [
    preferences,
    messages,
    tasks,
    notes,
    onAddMessages,
    onExecuteActions,
    onError,
  ]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  const stopWavPlayback = useCallback(() => {
    if (wavAnimFrameRef.current !== null) {
      cancelAnimationFrame(wavAnimFrameRef.current);
      wavAnimFrameRef.current = null;
    }
    if (wavAudioRef.current) {
      wavAudioRef.current.pause();
      wavAudioRef.current.src = "";
      wavAudioRef.current = null;
    }
    setSpeakingMessageId(null);
    audioLevelRef.current = 0;
  }, []);

  // Speak text using Gemini 3.8 Flash Lite TTS (natural female Hindi voice)
  const speakText = useCallback(
    async (text: string, messageId?: string) => {
      if (!text.trim()) return;
      stopWavPlayback();

      try {
        setSpeakingMessageId(messageId || "active");
        if (!wsRef.current) {
          setAssistantState("speaking");
        }

        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            voiceName: latestPropsRef.current.preferences.voiceName,
            language: latestPropsRef.current.preferences.language,
          }),
        });

        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          throw new Error(data.error || "Unable to synthesize voice reply.");
        }

        const data = (await res.json()) as {
          audioBase64: string;
          mimeType: string;
        };

        const audio = new Audio(
          `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`
        );
        wavAudioRef.current = audio;

        // Animate smooth synthetic speaking envelope for WAV playback
        let phase = 0;
        const pumpLevel = () => {
          if (!wavAudioRef.current || wavAudioRef.current.paused) {
            audioLevelRef.current = 0;
            return;
          }
          phase += 0.22;
          audioLevelRef.current =
            0.32 +
            Math.abs(Math.sin(phase)) * 0.35 +
            Math.abs(Math.sin(phase * 2.3)) * 0.18;
          wavAnimFrameRef.current = requestAnimationFrame(pumpLevel);
        };

        audio.onplay = () => {
          pumpLevel();
        };

        audio.onended = () => {
          stopWavPlayback();
          if (!wsRef.current) {
            setAssistantState("idle");
          }
        };

        audio.onerror = () => {
          stopWavPlayback();
          if (!wsRef.current) {
            setAssistantState("idle");
          }
        };

        await audio.play();
      } catch (err) {
        stopWavPlayback();
        if (!wsRef.current) {
          setAssistantState("idle");
        }
        const msg =
          err instanceof Error ? err.message : "Voice playback failed.";
        latestPropsRef.current.onError(msg);
      }
    },
    [stopWavPlayback]
  );

  // Stop Live Voice-to-Voice Session cleanly
  const stopLiveSession = useCallback(() => {
    if (processorRef.current) {
      try {
        processorRef.current.disconnect();
      } catch {
        // ignore
      }
      processorRef.current.onaudioprocess = null;
      processorRef.current = null;
    }

    if (inputCtxRef.current) {
      void inputCtxRef.current.close();
      inputCtxRef.current = null;
    }

    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }

    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {
        // ignore
      }
      wsRef.current = null;
    }

    if (pcmPlayerRef.current) {
      pcmPlayerRef.current.close();
      pcmPlayerRef.current = null;
    }

    // Flush any unsaved transcripts before closing
    const flushed: ChatMessage[] = [];
    if (pendingUserTranscriptRef.current.trim()) {
      flushed.push({
        id: crypto.randomUUID(),
        role: "user",
        text: pendingUserTranscriptRef.current.trim(),
        timestamp: Date.now() - 10,
        mode: "live",
      });
    }
    if (pendingKayaTranscriptRef.current.trim()) {
      flushed.push({
        id: crypto.randomUUID(),
        role: "assistant",
        text: pendingKayaTranscriptRef.current.trim(),
        timestamp: Date.now(),
        mode: "live",
        actionsTaken:
          pendingActionsSummaryRef.current.length > 0
            ? [...pendingActionsSummaryRef.current]
            : undefined,
      });
    }
    if (flushed.length > 0) {
      latestPropsRef.current.onAddMessages(flushed);
    }

    pendingUserTranscriptRef.current = "";
    pendingKayaTranscriptRef.current = "";
    pendingActionsSummaryRef.current = [];
    setLiveUserTranscript("");
    setLiveKayaTranscript("");
    setIsLiveActive(false);
    setIsMuted(false);
    setAssistantState("idle");
    audioLevelRef.current = 0;
  }, []);

  // Start Real-Time Voice-to-Voice Session (Gemini 3.8 Live)
  const startLiveSession = useCallback(async () => {
    latestPropsRef.current.onError(null);
    stopWavPlayback();

    if (isLiveActive) {
      stopLiveSession();
      return;
    }

    try {
      setAssistantState("connecting");

      // Request mobile-friendly microphone with echo cancellation
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
      streamRef.current = stream;

      // Initialize 24kHz PCM player for Kaya's voice
      const player = new PcmStreamPlayer((speaking) => {
        if (wsRef.current) {
          setAssistantState(speaking ? "speaking" : "listening");
        }
      });
      player.init();
      pcmPlayerRef.current = player;

      // Connect WebSocket bridge
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const ws = new WebSocket(`${protocol}//${window.location.host}/api/live`);
      wsRef.current = ws;

      ws.onopen = () => {
        const { preferences: prefs, messages: msgs, tasks: tks, notes: nts } =
          latestPropsRef.current;

        ws.send(
          JSON.stringify({
            type: "init",
            config: {
              language: prefs.language,
              voiceName: prefs.voiceName,
              userName: prefs.userName,
              localTime: new Date().toLocaleString(),
              tasks: tks.map((t) => ({
                id: t.id,
                title: t.title,
                dueTime: t.dueTime,
                completed: t.completed,
                priority: t.priority,
              })),
              notes: nts.map((n) => ({ title: n.title, content: n.content })),
              recentHistory: msgs.slice(-8).map((m) => ({
                role: m.role,
                text: m.text,
              })),
            },
          })
        );
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data as string) as {
            type: string;
            data?: string;
            text?: string;
            message?: string;
            actions?: AssistantAction[];
          };

          if (msg.type === "ready") {
            setIsLiveActive(true);
            setAssistantState("listening");

            // Begin capturing 16kHz PCM mic stream
            const AudioCtx =
              window.AudioContext ||
              (window as unknown as { webkitAudioContext: typeof AudioContext })
                .webkitAudioContext;
            const inputCtx = new AudioCtx({ sampleRate: 16000 });
            inputCtxRef.current = inputCtx;
            if (inputCtx.state === "suspended") {
              void inputCtx.resume();
            }

            const source = inputCtx.createMediaStreamSource(stream);
            const processor = inputCtx.createScriptProcessor(4096, 1, 1);
            processorRef.current = processor;

            processor.onaudioprocess = (e) => {
              if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
                return;
              }
              const inputSamples = e.inputBuffer.getChannelData(0);

              // Update visualizer amplitude from either Kaya's voice or user's mic
              const outLevel = pcmPlayerRef.current?.getOutputLevel() || 0;
              if (outLevel > 0.03) {
                audioLevelRef.current = outLevel;
              } else if (!isMutedRef.current) {
                audioLevelRef.current = computeRmsLevel(inputSamples);
              } else {
                audioLevelRef.current = 0;
              }

              if (isMutedRef.current) return;

              const downsampled = downsampleTo16kHz(
                inputSamples,
                inputCtx.sampleRate
              );
              const base64 = float32ToPcm16Base64(downsampled);
              wsRef.current.send(JSON.stringify({ type: "audio", data: base64 }));
            };

            source.connect(processor);
            // Connect to silent destination to keep ScriptProcessor alive without feedback
            const silentGain = inputCtx.createGain();
            silentGain.gain.value = 0;
            processor.connect(silentGain);
            silentGain.connect(inputCtx.destination);
          } else if (msg.type === "audio" && msg.data) {
            pcmPlayerRef.current?.enqueueBase64Pcm(msg.data);
          } else if (msg.type === "interrupted") {
            pcmPlayerRef.current?.interrupt();
          } else if (msg.type === "input_transcript" && msg.text) {
            pendingUserTranscriptRef.current += msg.text;
            setLiveUserTranscript(pendingUserTranscriptRef.current.trim());
          } else if (msg.type === "output_transcript" && msg.text) {
            pendingKayaTranscriptRef.current += msg.text;
            setLiveKayaTranscript(pendingKayaTranscriptRef.current.trim());
          } else if (msg.type === "actions" && msg.actions) {
            const summaries = latestPropsRef.current.onExecuteActions(
              msg.actions
            );
            pendingActionsSummaryRef.current.push(...summaries);
          } else if (msg.type === "turn_complete") {
            const turnMessages: ChatMessage[] = [];
            if (pendingUserTranscriptRef.current.trim()) {
              turnMessages.push({
                id: crypto.randomUUID(),
                role: "user",
                text: pendingUserTranscriptRef.current.trim(),
                timestamp: Date.now() - 10,
                mode: "live",
              });
            }
            if (pendingKayaTranscriptRef.current.trim()) {
              turnMessages.push({
                id: crypto.randomUUID(),
                role: "assistant",
                text: pendingKayaTranscriptRef.current.trim(),
                timestamp: Date.now(),
                mode: "live",
                actionsTaken:
                  pendingActionsSummaryRef.current.length > 0
                    ? [...pendingActionsSummaryRef.current]
                    : undefined,
              });
            }
            if (turnMessages.length > 0) {
              latestPropsRef.current.onAddMessages(turnMessages);
            }
            pendingUserTranscriptRef.current = "";
            pendingKayaTranscriptRef.current = "";
            pendingActionsSummaryRef.current = [];
            setLiveUserTranscript("");
            setLiveKayaTranscript("");
          } else if (msg.type === "error") {
            latestPropsRef.current.onError(
              msg.message || "Voice connection encountered an error."
            );
            stopLiveSession();
          } else if (msg.type === "closed") {
            stopLiveSession();
          }
        } catch (err) {
          console.error("Error parsing live WS message:", err);
        }
      };

      ws.onerror = () => {
        latestPropsRef.current.onError(
          "Could not connect to Kaya's live voice stream. Try Quick Voice or Text Chat."
        );
        stopLiveSession();
      };

      ws.onclose = () => {
        if (wsRef.current === ws) {
          stopLiveSession();
        }
      };
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Microphone permission was denied. Please allow microphone access to talk with Kaya."
          : err instanceof Error
          ? err.message
          : "Unable to start microphone.";
      latestPropsRef.current.onError(msg);
      stopLiveSession();
    }
  }, [isLiveActive, stopLiveSession, stopWavPlayback]);

  // Send a text message (works both as smart grounded chat and auto-speaks reply in female Hindi voice)
  const sendTextMessage = useCallback(
    async (text: string, mode: "text" | "voice" = "text") => {
      const trimmed = text.trim();
      if (!trimmed) return;
      latestPropsRef.current.onError(null);
      stopWavPlayback();

      // If Live session is already active, nudge it directly with text too
      if (isLiveActive && wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: "text", text: trimmed }));
        latestPropsRef.current.onAddMessages([
          {
            id: crypto.randomUUID(),
            role: "user",
            text: trimmed,
            timestamp: Date.now(),
            mode: "text",
          },
        ]);
        return;
      }

      const userMsg: ChatMessage = {
        id: crypto.randomUUID(),
        role: "user",
        text: trimmed,
        timestamp: Date.now(),
        mode,
      };
      latestPropsRef.current.onAddMessages([userMsg]);
      setAssistantState("thinking");

      try {
        const { preferences: prefs, messages: prevMsgs, tasks: tks, notes: nts } =
          latestPropsRef.current;

        const res = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: trimmed,
            history: [...prevMsgs.slice(-12), userMsg].map((m) => ({
              role: m.role,
              text: m.text,
            })),
            context: {
              language: prefs.language,
              userName: prefs.userName,
              localTime: new Date().toLocaleString(),
              tasks: tks.map((t) => ({
                id: t.id,
                title: t.title,
                dueTime: t.dueTime,
                completed: t.completed,
                priority: t.priority,
              })),
              notes: nts.map((n) => ({ title: n.title, content: n.content })),
            },
          }),
        });

        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Kaya could not process your request.");
        }

        const actionSummaries =
          Array.isArray(data.actions) && data.actions.length > 0
            ? latestPropsRef.current.onExecuteActions(data.actions)
            : [];

        const assistantMsg: ChatMessage = {
          id: crypto.randomUUID(),
          role: "assistant",
          text: data.reply,
          timestamp: Date.now(),
          mode,
          sources: Array.isArray(data.sources) ? data.sources : undefined,
          actionsTaken:
            actionSummaries.length > 0 ? actionSummaries : undefined,
        };

        latestPropsRef.current.onAddMessages([assistantMsg]);

        if (mode === "voice" || prefs.autoSpeakReplies) {
          void speakText(assistantMsg.text, assistantMsg.id);
        } else {
          setAssistantState("idle");
        }
      } catch (err) {
        setAssistantState("idle");
        const msg =
          err instanceof Error ? err.message : "Unable to reach Kaya.";
        latestPropsRef.current.onError(msg);
      }
    },
    [isLiveActive, speakText, stopWavPlayback]
  );

  // Quick Push-to-Talk Voice Recording (MediaRecorder -> Gemini 3.5 Transcribe -> Grounded Chat -> Female Hindi TTS)
  const toggleQuickVoice = useCallback(async () => {
    latestPropsRef.current.onError(null);

    if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
      mediaRecorderRef.current.stop();
      return;
    }

    if (isLiveActive) {
      stopLiveSession();
    }
    stopWavPlayback();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/mp4")
        ? "audio/mp4"
        : "audio/webm";

      const recorder = new MediaRecorder(stream, { mimeType });
      recordedChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) {
          recordedChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaRecorderRef.current = null;
        audioLevelRef.current = 0;

        const blob = new Blob(recordedChunksRef.current, { type: mimeType });
        if (blob.size < 400) {
          setAssistantState("idle");
          return;
        }

        setAssistantState("thinking");
        try {
          const base64 = await blobToBase64(blob);
          const res = await fetch("/api/transcribe", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ audioBase64: base64, mimeType }),
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || "Could not transcribe voice.");
          }
          if (data.transcript && data.transcript.trim()) {
            await sendTextMessage(data.transcript.trim(), "voice");
          } else {
            setAssistantState("idle");
            latestPropsRef.current.onError(
              "I couldn't hear clearly. Please try speaking again."
            );
          }
        } catch (err) {
          setAssistantState("idle");
          latestPropsRef.current.onError(
            err instanceof Error ? err.message : "Voice transcription failed."
          );
        }
      };

      setAssistantState("recording");
      recorder.start();
    } catch (err) {
      const msg =
        err instanceof Error && err.name === "NotAllowedError"
          ? "Microphone permission was denied. Please allow mic access."
          : "Could not access microphone.";
      latestPropsRef.current.onError(msg);
      setAssistantState("idle");
    }
  }, [isLiveActive, sendTextMessage, stopLiveSession, stopWavPlayback]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopLiveSession();
      stopWavPlayback();
    };
  }, [stopLiveSession, stopWavPlayback]);

  return {
    assistantState,
    isLiveActive,
    isMuted,
    setIsMuted,
    liveUserTranscript,
    liveKayaTranscript,
    speakingMessageId,
    audioLevelRef,
    startLiveSession,
    stopLiveSession,
    sendTextMessage,
    toggleQuickVoice,
    speakText,
    stopWavPlayback,
  };
}

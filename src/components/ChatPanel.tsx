import React, { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  Check,
  Copy,
  ExternalLink,
  Mic,
  Send,
  Square,
  Volume2,
} from "lucide-react";
import type { AssistantState, ChatMessage } from "../types";

interface ChatPanelProps {
  messages: ChatMessage[];
  liveUserTranscript: string;
  liveKayaTranscript: string;
  assistantState: AssistantState;
  speakingMessageId: string | null;
  onSendMessage: (text: string) => void;
  onSpeakMessage: (text: string, messageId: string) => void;
  onStopSpeaking: () => void;
  onToggleQuickVoice: () => void;
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export const ChatPanel: React.FC<ChatPanelProps> = ({
  messages,
  liveUserTranscript,
  liveKayaTranscript,
  assistantState,
  speakingMessageId,
  onSendMessage,
  onSpeakMessage,
  onStopSpeaking,
  onToggleQuickVoice,
}) => {
  const [input, setInput] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, liveUserTranscript, liveKayaTranscript, assistantState]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || assistantState === "thinking") return;
    const text = input.trim();
    setInput("");
    onSendMessage(text);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // clipboard unavailable
    }
  };

  const isRecording = assistantState === "recording";

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Scrollable Message History */}
      <div className="flex-1 overflow-y-auto kaya-scroll px-4 sm:px-5 py-4 space-y-5">
        {messages.length === 0 && !liveUserTranscript && !liveKayaTranscript ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-10 px-4">
            <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Namaste, I am Kaya
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400 max-w-sm leading-relaxed">
              Ask me anything in Hindi, Marathi, or English. I remember our
              conversation, answer general questions, and organize your daily
              tasks.
            </p>
          </div>
        ) : (
          <>
            {messages.map((msg) => {
              const isUser = msg.role === "user";
              const isThisSpeaking = speakingMessageId === msg.id;

              return (
                <motion.div
                  key={msg.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className={`flex flex-col ${
                    isUser ? "items-end" : "items-start"
                  }`}
                >
                  {/* Unboxed quiet metadata line */}
                  <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5 px-1">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {isUser ? "You" : "Kaya"}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{msg.mode}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      {formatTime(msg.timestamp)}
                    </span>
                  </div>

                  {/* Message Body */}
                  <div
                    className={`max-w-[90%] sm:max-w-[85%] rounded-2xl px-4 py-3 text-[15px] leading-relaxed whitespace-pre-wrap break-words ${
                      isUser
                        ? "bg-sky-600 text-white dark:bg-sky-500/20 dark:text-slate-100 dark:border dark:border-sky-400/25"
                        : "bg-white text-slate-900 border border-slate-200/80 dark:bg-[#111927] dark:text-slate-100 dark:border-slate-800/90"
                    }`}
                  >
                    {msg.text}

                    {/* Actions Executed Summary */}
                    {msg.actionsTaken && msg.actionsTaken.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/60 space-y-1">
                        {msg.actionsTaken.map((act, idx) => (
                          <p
                            key={idx}
                            className="text-xs font-medium text-sky-700 dark:text-sky-300"
                          >
                            {act}
                          </p>
                        ))}
                      </div>
                    )}

                    {/* Web Grounding Sources */}
                    {msg.sources && msg.sources.length > 0 && (
                      <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/60">
                        <p className="text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                          Sources
                        </p>
                        <div className="flex flex-wrap gap-x-4 gap-y-1.5">
                          {msg.sources.map((src, idx) => (
                            <a
                              key={idx}
                              href={src.uri}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline max-w-[220px] truncate"
                            >
                              <span className="truncate">{src.title}</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Assistant Audio & Copy Actions */}
                  {!isUser && (
                    <div className="mt-1.5 flex items-center gap-1 px-1">
                      <button
                        type="button"
                        onClick={() =>
                          isThisSpeaking
                            ? onStopSpeaking()
                            : onSpeakMessage(msg.text, msg.id)
                        }
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                      >
                        {isThisSpeaking ? (
                          <>
                            <Square className="w-3.5 h-3.5 fill-current" />
                            <span>Stop</span>
                          </>
                        ) : (
                          <>
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>Listen</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.id, msg.text)}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-2.5 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors cursor-pointer"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                            <span>Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </motion.div>
              );
            })}

            {/* Live in-progress captions */}
            {liveUserTranscript && (
              <div className="flex flex-col items-end">
                <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 px-1">
                  You · Speaking
                </span>
                <div className="max-w-[85%] rounded-2xl px-4 py-2.5 text-sm bg-sky-600/85 text-white dark:bg-sky-500/15 dark:text-sky-100 border border-sky-400/20">
                  {liveUserTranscript}
                </div>
              </div>
            )}

            {liveKayaTranscript && (
              <div className="flex flex-col items-start">
                <span className="text-xs text-slate-500 dark:text-slate-400 mb-1 px-1">
                  Kaya · Speaking
                </span>
                <div className="max-w-[85%] rounded-2xl px-4 py-2.5 text-sm bg-white text-slate-900 border border-slate-200/80 dark:bg-[#111927] dark:text-slate-100 dark:border-slate-800">
                  {liveKayaTranscript}
                </div>
              </div>
            )}

            {assistantState === "thinking" && (
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 px-1">
                <span>Kaya is thinking…</span>
              </div>
            )}
          </>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Bottom Text + Quick Voice Composer */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 p-3 sm:p-4 border-t border-slate-200/80 dark:border-slate-800/80 bg-white/90 dark:bg-[#0B111C]/90 backdrop-blur-md"
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleQuickVoice}
            aria-label={
              isRecording ? "Stop voice recording" : "Quick voice message"
            }
            className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
              isRecording
                ? "bg-rose-600 text-white hover:bg-rose-700"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800/90 dark:text-slate-200 dark:hover:bg-slate-700"
            }`}
          >
            {isRecording ? (
              <Square className="w-4 h-4 fill-current" />
            ) : (
              <Mic className="w-5 h-5" />
            )}
          </button>

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              isRecording
                ? "Recording… tap stop to send"
                : "Ask Kaya in Hindi, Marathi, or English…"
            }
            disabled={isRecording}
            className="flex-1 min-h-[44px] px-4 rounded-xl text-sm bg-slate-100/90 dark:bg-[#121B2B] text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 border border-transparent focus:border-sky-500/60 focus:outline-none transition-colors"
          />

          <button
            type="submit"
            disabled={!input.trim() || assistantState === "thinking" || isRecording}
            aria-label="Send message"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-40 disabled:cursor-not-allowed transition-colors shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </form>
    </div>
  );
};

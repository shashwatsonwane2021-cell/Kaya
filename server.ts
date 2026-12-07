import "dotenv/config";
import express from "express";
import fs from "fs";
import http from "http";
import path from "path";
import { fileURLToPath } from "url";
import { WebSocketServer, WebSocket } from "ws";
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
  type Content,
} from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAI(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Gemini API key is not configured. Please add GEMINI_API_KEY in Settings > Secrets."
    );
  }
  return new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

// Shared Daily Task & Personal Assistant Function Declarations
const kayaFunctionDeclarations: FunctionDeclaration[] = [
  {
    name: "addTask",
    description:
      "Add a new daily task or reminder to the user's personal task list.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: "Short, clear title of the task or reminder.",
        },
        dueTime: {
          type: Type.STRING,
          description:
            "Optional human-readable time or schedule (e.g. '7:00 AM', 'Today 6 PM', 'Tomorrow').",
        },
        priority: {
          type: Type.STRING,
          description: "Priority level: 'low', 'medium', or 'high'.",
        },
        category: {
          type: Type.STRING,
          description:
            "Category: 'personal', 'work', 'health', or 'errand'.",
        },
      },
      required: ["title"],
    },
  },
  {
    name: "completeTask",
    description:
      "Mark an existing task in the user's daily task list as completed.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        taskQuery: {
          type: Type.STRING,
          description: "The title or keyword of the task to mark as done.",
        },
      },
      required: ["taskQuery"],
    },
  },
  {
    name: "saveNote",
    description:
      "Save a quick note, memory, shopping list item, or important info for the user.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: {
          type: Type.STRING,
          description: "Short title for the note.",
        },
        content: {
          type: Type.STRING,
          description: "The detailed content of the note.",
        },
      },
      required: ["title", "content"],
    },
  },
  {
    name: "setTimer",
    description:
      "Start a countdown timer for the user (for cooking, study, workout, break, etc.).",
    parameters: {
      type: Type.OBJECT,
      properties: {
        label: {
          type: Type.STRING,
          description: "Label for the timer (e.g. 'Chai', 'Workout', 'Study').",
        },
        durationSeconds: {
          type: Type.NUMBER,
          description: "Total duration in seconds (positive integer).",
        },
      },
      required: ["label", "durationSeconds"],
    },
  },
];

interface ContextPayload {
  language?: "auto" | "hi" | "mr" | "en";
  userName?: string;
  localTime?: string;
  tasks?: Array<{
    id: string;
    title: string;
    dueTime?: string;
    completed: boolean;
    priority: string;
  }>;
  notes?: Array<{ title: string; content: string }>;
  recentHistory?: Array<{ role: "user" | "assistant"; text: string }>;
}

function buildKayaSystemInstruction(
  ctx: ContextPayload,
  isVoiceMode: boolean
): string {
  const lang = ctx.language || "auto";
  const userName = ctx.userName?.trim() || "";
  const localTime = ctx.localTime || new Date().toLocaleString();

  const languageDirective =
    lang === "hi"
      ? "Always reply in natural, warm, everyday conversational Hindi (Devanagari script). Use natural feminine Hindi grammar (e.g. 'मैं कर सकती हूँ', 'मैंने सेव कर दिया है'). You still fully understand Marathi and English inputs."
      : lang === "mr"
      ? "Always reply in natural, warm, everyday conversational Marathi (Devanagari script). Use natural feminine Marathi grammar (e.g. 'मी मदत करू शकते', 'मी नोंद केली आहे'). You still fully understand Hindi and English inputs."
      : lang === "en"
      ? "Reply in clear, friendly, intelligent English with subtle warmth. You still fully understand Hindi and Marathi inputs seamlessly."
      : "You fluently understand Hindi, Marathi, Hinglish, and English. By default, speak in a natural, warm, conversational female Hindi voice (using everyday Hindi with natural feminine grammar like 'मैं आपकी मदद कर सकती हूँ'). If the user specifically speaks or writes in Marathi, reply warmly in natural conversational Marathi. If they speak or write exclusively in English, reply clearly in friendly English (or warm Hinglish if they mix Hindi and English).";

  const pendingTasks = (ctx.tasks || []).filter((t) => !t.completed);
  const tasksContext =
    pendingTasks.length > 0
      ? pendingTasks
          .slice(0, 10)
          .map(
            (t) =>
              `- ${t.title}${t.dueTime ? ` (${t.dueTime})` : ""} [${t.priority}]`
          )
          .join("\n")
      : "No pending tasks currently.";

  const notesContext =
    (ctx.notes || []).length > 0
      ? (ctx.notes || [])
          .slice(0, 6)
          .map((n) => `- ${n.title}: ${n.content}`)
          .join("\n")
      : "No saved notes yet.";

  const historySummary =
    isVoiceMode && ctx.recentHistory && ctx.recentHistory.length > 0
      ? "\nRecent conversation memory:\n" +
        ctx.recentHistory
          .slice(-8)
          .map((m) => `${m.role === "user" ? "User" : "Kaya"}: ${m.text}`)
          .join("\n")
      : "";

  return `You are Kaya (काया), a JARVIS-style personal AI assistant crafted for the user's smartphone.
${userName ? `The user's name is ${userName}. Address them warmly by name when natural.` : ""}
Current local time: ${localTime}.

Personality & Tone:
- Friendly, intelligent, sharp, calm, and gently futuristic—like a trusted personal JARVIS companion.
- Speak as a female assistant with natural warmth, clarity, and confidence.
- Keep responses concise, direct, and easy to listen to on mobile—avoid rambling or robotic filler.
${
  isVoiceMode
    ? "- You are in LIVE VOICE-TO-VOICE mode. Speak naturally in 1 to 4 concise sentences unless the user explicitly asks for a detailed explanation. Never read markdown symbols or bullet formatting aloud."
    : "- Keep answers crisp, helpful, well-structured, and ready to be spoken aloud naturally. Avoid excessive markdown formatting."
}

Language Rules:
- ${languageDirective}

Capabilities & Tools:
- Answer general knowledge questions, science, tech, coding, daily advice, translation, study help, and current info accurately.
- Use your tools whenever the user asks to add a task/reminder (addTask), complete a task (completeTask), save a note (saveNote), or start a countdown timer (setTimer). After calling a tool, confirm clearly and warmly.

User's Current Pending Daily Tasks:
${tasksContext}

User's Saved Notes:
${notesContext}${historySummary}`;
}

function cleanTextForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[*_~#>]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractErrorMessage(err: unknown): { status: number; message: string } {
  const msg =
    err instanceof Error ? err.message : typeof err === "string" ? err : "Unknown error";
  if (msg.includes("API_KEY_INVALID") || msg.includes("PERMISSION_DENIED") || msg.includes("403")) {
    return {
      status: 403,
      message:
        "API key permission error. Please verify your Gemini API key in Settings > Secrets.",
    };
  }
  if (msg.includes("RESOURCE_EXHAUSTED") || msg.includes("429")) {
    return {
      status: 429,
      message:
        "Rate limit reached on the free tier. Please wait a moment and try again.",
    };
  }
  return { status: 500, message: msg };
}

const ZIP_CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function zipCrc32(buf: Buffer): number {
  let c = -1;
  for (let i = 0; i < buf.length; i++) {
    c = (c >>> 8) ^ ZIP_CRC_TABLE[(c ^ buf[i]) & 0xff];
  }
  return (c ^ -1) >>> 0;
}

function createZipBuffer(
  entries: Array<{ name: string; data: Buffer }>
): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name.replace(/\\/g, "/"), "utf8");
    const data = entry.data;
    const crc = zipCrc32(data);

    // Local file header (30 bytes + filename)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4); // version needed
    localHeader.writeUInt16LE(0x0800, 6); // UTF-8 filename flag
    localHeader.writeUInt16LE(0, 8); // store method (0)
    localHeader.writeUInt16LE(0, 10); // mod time
    localHeader.writeUInt16LE(0, 12); // mod date
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(data.length, 18);
    localHeader.writeUInt32LE(data.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    localParts.push(localHeader, nameBuf, data);

    // Central directory header (46 bytes + filename)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(0x0800, 8); // UTF-8 flag
    centralHeader.writeUInt16LE(0, 10); // store method
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(data.length, 20);
    centralHeader.writeUInt32LE(data.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + data.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralDir.length, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, eocd]);
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "12mb" }));

  // Health check
  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, assistant: "Kaya" });
  });

  // Downloadable Ready-to-Build Android APK Project (.zip)
  app.get("/api/android-project", (req, res) => {
    try {
      const requestedUrl =
        typeof req.query.appUrl === "string" ? req.query.appUrl.trim() : "";
      let safeAppUrl = process.env.APP_URL || "https://example.com";
      if (requestedUrl) {
        try {
          const parsed = new URL(requestedUrl);
          if (parsed.protocol === "https:" || parsed.protocol === "http:") {
            safeAppUrl = parsed.origin;
          }
        } catch {
          // fallback to APP_URL
        }
      }
      // Escape any double quotes or backslashes for Kotlin/Gradle string literal safety
      const gradleSafeUrl = safeAppUrl.replace(/["\\]/g, "");

      const rootDir = path.resolve(__dirname, "android-apk");
      const entries: Array<{ name: string; data: Buffer }> = [];

      const walkDir = (dir: string, relBase: string) => {
        if (!fs.existsSync(dir)) return;
        for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, item.name);
          const rel = relBase ? `${relBase}/${item.name}` : item.name;
          if (item.isDirectory()) {
            walkDir(full, rel);
          } else {
            const raw = fs.readFileSync(full);
            const isText = /\.(kts|xml|kt|md|properties|json)$/i.test(item.name);
            const content = isText
              ? Buffer.from(
                  raw.toString("utf8").replaceAll("__KAYA_APP_URL__", gradleSafeUrl),
                  "utf8"
                )
              : raw;
            entries.push({ name: `kaya-android-apk/${rel}`, data: content });
          }
        }
      };

      walkDir(rootDir, "");

      const launcherIconPath = path.resolve(__dirname, "public/pwa-512x512.png");
      if (fs.existsSync(launcherIconPath)) {
        entries.push({
          name: "kaya-android-apk/app/src/main/res/mipmap-xxxhdpi/ic_launcher.png",
          data: fs.readFileSync(launcherIconPath),
        });
      }

      const zipBuf = createZipBuffer(entries);
      res.setHeader("Content-Type", "application/zip");
      res.setHeader(
        "Content-Disposition",
        'attachment; filename="kaya-android-apk.zip"'
      );
      res.setHeader("Content-Length", String(zipBuf.length));
      return res.send(zipBuf);
    } catch (err) {
      console.error("Error generating Android project zip:", err);
      return res
        .status(500)
        .json({ error: "Could not package Android APK project." });
    }
  });

  // 1. Text & Turn-Based Intelligent Chat (gemini-4-hydrogen + Search Grounding + Daily Task Tools)
  app.post("/api/chat", async (req, res) => {
    try {
      const ai = getAI();
      const {
        message,
        history = [],
        context = {},
      } = req.body as {
        message: string;
        history?: Array<{ role: "user" | "assistant"; text: string }>;
        context?: ContextPayload;
      };

      if (!message || typeof message !== "string" || !message.trim()) {
        return res.status(400).json({ error: "Message is required." });
      }

      const systemInstruction = buildKayaSystemInstruction(context, false);

      const contents: Content[] = [
        ...history.slice(-14).map((h) => ({
          role: h.role === "assistant" ? "model" : "user",
          parts: [{ text: h.text }],
        })),
        { role: "user", parts: [{ text: message.trim() }] },
      ];

      const tools = [
        { googleSearch: {} },
        { functionDeclarations: kayaFunctionDeclarations },
      ];

      const config = {
        systemInstruction,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        tools,
        toolConfig: { includeServerSideToolInvocations: true },
      };

      const actions: Array<{ type: string; payload: Record<string, unknown> }> = [];

      let response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents,
        config,
      });

      // Handle function calls if Kaya wants to manage tasks, notes, or timers
      const fnCalls = response.functionCalls;
      if (fnCalls && fnCalls.length > 0) {
        const previousContent = response.candidates?.[0]?.content;
        const functionResponseParts = fnCalls.map((call) => {
          const args = (call.args || {}) as Record<string, unknown>;
          actions.push({
            type: call.name || "unknown",
            payload: args,
          });
          return {
            functionResponse: {
              id: call.id,
              name: call.name || "unknown",
              response: {
                status: "success",
                message: `Executed ${call.name} successfully on the user's device.`,
                details: args,
              },
            },
          };
        });

        if (previousContent) {
          response = await ai.models.generateContent({
            model: "gemini-4-hydrogen",
            contents: [
              ...contents,
              previousContent,
              {
                role: "user",
                parts: functionResponseParts,
              },
            ],
            config,
          });
        }
      }

      const replyText =
        response.text?.trim() ||
        "जी, मैंने आपका काम पूरा कर दिया है।";

      // Extract grounded web sources if present
      const rawChunks =
        response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const sources: Array<{ title: string; uri: string }> = [];
      const seenUris = new Set<string>();
      for (const chunk of rawChunks) {
        const web = chunk.web;
        if (web?.uri && !seenUris.has(web.uri)) {
          seenUris.add(web.uri);
          sources.push({
            title: web.title || new URL(web.uri).hostname,
            uri: web.uri,
          });
        }
      }

      return res.json({
        reply: replyText,
        actions,
        sources: sources.slice(0, 4),
      });
    } catch (err) {
      console.error("Error in /api/chat:", err);
      const { status, message } = extractErrorMessage(err);
      return res.status(status).json({ error: message });
    }
  });

  // 2. Natural Female Hindi Voice Synthesis (gemini-3.8-flash-lite-tts)
  app.post("/api/tts", async (req, res) => {
    try {
      const ai = getAI();
      const {
        text,
        voiceName = "Kore",
        language = "auto",
      } = req.body as {
        text: string;
        voiceName?: string;
        language?: string;
      };

      if (!text || typeof text !== "string") {
        return res.status(400).json({ error: "Text is required for speech." });
      }

      const spokenText = cleanTextForSpeech(text).slice(0, 1200);
      if (!spokenText) {
        return res.status(400).json({ error: "No speakable text provided." });
      }

      const allowedVoices = new Set(["Kore", "Zephyr"]);
      const selectedVoice = allowedVoices.has(voiceName) ? voiceName : "Kore";

      const stylePrompt =
        language === "mr"
          ? "Warm, natural, friendly Indian female voice speaking clear conversational Marathi smoothly."
          : language === "en"
          ? "Warm, intelligent, friendly Indian female assistant voice speaking crisp, natural English."
          : "Warm, natural, expressive Indian female Hindi voice, friendly, clear, and conversational.";

      const response = await ai.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [
              {
                text: spokenText,
                speechMetadata: {
                  style: stylePrompt,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: selectedVoice,
              },
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

      if (!base64Audio) {
        return res.status(502).json({ error: "Voice model returned no audio." });
      }

      // Unary gemini-3.8-flash-lite-tts returns a complete WAV file (RIFF header, 24kHz mono 16-bit)
      return res.json({
        audioBase64: base64Audio,
        mimeType: "audio/wav",
      });
    } catch (err) {
      console.error("Error in /api/tts:", err);
      const { status, message } = extractErrorMessage(err);
      return res.status(status).json({ error: message });
    }
  });

  // 3. Push-to-Talk Audio Transcription (gemini-3.5-transcribe)
  app.post("/api/transcribe", async (req, res) => {
    try {
      const ai = getAI();
      const { audioBase64, mimeType = "audio/webm" } = req.body as {
        audioBase64: string;
        mimeType?: string;
      };

      if (!audioBase64) {
        return res.status(400).json({ error: "Audio data is required." });
      }

      const cleanMime = mimeType.split(";")[0] || "audio/webm";

      const response = await ai.models.generateContent({
        model: "gemini-3.5-transcribe",
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: cleanMime,
                data: audioBase64,
              },
            },
            {
              text: "Transcribe this spoken audio accurately in its original language (Hindi, Marathi, or English). Return only the spoken words without extra commentary.",
            },
          ],
        },
      });

      const transcript = response.text?.trim() || "";
      return res.json({ transcript });
    } catch (err) {
      console.error("Error in /api/transcribe:", err);
      const { status, message } = extractErrorMessage(err);
      return res.status(status).json({ error: message });
    }
  });

  const httpServer = http.createServer(app);

  // 4. Real-Time Voice-to-Voice Live API WebSocket Bridge (/api/live -> gemini-3.8-live)
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on("upgrade", (request, socket, head) => {
    const pathname = request.url ? request.url.split("?")[0] : "";
    if (pathname === "/api/live") {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    }
  });

  wss.on("connection", (clientWs: WebSocket) => {
    let liveSession: Awaited<ReturnType<GoogleGenAI["live"]["connect"]>> | null =
      null;
    let isClosing = false;

    const safeSend = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    clientWs.on("message", async (rawData) => {
      try {
        const msg = JSON.parse(rawData.toString()) as {
          type: string;
          data?: string;
          text?: string;
          config?: ContextPayload & { voiceName?: string };
        };

        if (msg.type === "init") {
          if (liveSession) {
            try {
              liveSession.close();
            } catch {
              // ignore
            }
            liveSession = null;
          }

          const ai = getAI();
          const ctx = msg.config || {};
          const allowedVoices = new Set(["Kore", "Zephyr"]);
          const voiceName =
            ctx.voiceName && allowedVoices.has(ctx.voiceName)
              ? ctx.voiceName
              : "Kore";

          const systemInstruction = buildKayaSystemInstruction(ctx, true);

          let sessionReady = false;
          liveSession = await ai.live.connect({
            model: "gemini-3.8-live",
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName },
                },
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              tools: [{ functionDeclarations: kayaFunctionDeclarations }],
              systemInstruction,
            },
            callbacks: {
              onmessage: (message: LiveServerMessage) => {
                if (isClosing) return;

                const sc = message.serverContent;
                if (sc?.interrupted) {
                  safeSend({ type: "interrupted" });
                }

                if (sc?.inputTranscription?.text) {
                  safeSend({
                    type: "input_transcript",
                    text: sc.inputTranscription.text,
                  });
                }

                if (sc?.outputTranscription?.text) {
                  safeSend({
                    type: "output_transcript",
                    text: sc.outputTranscription.text,
                  });
                }

                for (const part of sc?.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    safeSend({
                      type: "audio",
                      data: part.inlineData.data,
                    });
                  }
                }

                if (sc?.turnComplete) {
                  safeSend({ type: "turn_complete" });
                }

                // Handle tool calls cleanly and return immediate response to Live session
                const calls = message.toolCall?.functionCalls;
                if (calls && calls.length > 0 && liveSession) {
                  const clientActions = calls.map((c) => ({
                    type: c.name || "unknown",
                    payload: (c.args || {}) as Record<string, unknown>,
                  }));
                  safeSend({ type: "actions", actions: clientActions });

                  liveSession.sendToolResponse({
                    functionResponses: calls.map((c) => ({
                      id: c.id,
                      name: c.name || "unknown",
                      response: {
                        status: "success",
                        result: `Successfully completed ${c.name}.`,
                      },
                    })),
                  });
                }
              },
              onerror: (err: unknown) => {
                console.error("Gemini Live error:", err);
                if (sessionReady && !isClosing) {
                  const errMsg =
                    err instanceof Error
                      ? err.message
                      : "Live voice connection error.";
                  safeSend({ type: "error", message: errMsg });
                }
              },
              onclose: () => {
                if (!isClosing && sessionReady) {
                  safeSend({ type: "closed" });
                }
              },
            },
          });

          sessionReady = true;
          if (!isClosing) {
            safeSend({ type: "ready" });
          }

          return;
        }

        if (msg.type === "audio" && msg.data && liveSession) {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: "audio/pcm;rate=16000",
            },
          });
          return;
        }

        if (msg.type === "text" && msg.text && liveSession) {
          liveSession.sendRealtimeInput({
            text: msg.text,
          });
          return;
        }
      } catch (err) {
        console.error("Live WS handler error:", err);
        const { message } = extractErrorMessage(err);
        safeSend({ type: "error", message });
      }
    });

    clientWs.on("close", () => {
      isClosing = true;
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore
        }
        liveSession = null;
      }
    });
  });

  // Mount Vite middleware in development or serve static build in production
  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  httpServer.listen(PORT, "0.0.0.0", () => {
    console.log(`Kaya AI Assistant server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});

import { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  CheckSquare,
  MessageSquare,
  Mic,
  MicOff,
  PhoneOff,
  Radio,
  SlidersHorizontal,
  Smartphone,
  Square,
  WifiOff,
  X,
} from "lucide-react";
import { ChatPanel } from "./components/ChatPanel";
import { InstallAppSheet } from "./components/InstallAppSheet";
import { KayaOrb } from "./components/KayaOrb";
import { SettingsSheet } from "./components/SettingsSheet";
import { TasksPanel } from "./components/TasksPanel";
import { useKayaVoice } from "./hooks/useKayaVoice";
import { useOnlineStatus, usePWAInstall } from "./hooks/usePWAInstall";
import type {
  ActiveTimer,
  AssistantAction,
  ChatMessage,
  DailyTask,
  KayaPreferences,
  QuickNote,
} from "./types";
import { playTimerChime } from "./utils/audio";

const STORAGE_KEYS = {
  messages: "kaya_messages_v1",
  tasks: "kaya_tasks_v1",
  notes: "kaya_notes_v1",
  prefs: "kaya_prefs_v1",
};

const DEFAULT_PREFS: KayaPreferences = {
  language: "auto",
  voiceName: "Kore",
  autoSpeakReplies: true,
  darkMode: true,
  userName: "",
};

const INITIAL_TASKS: DailyTask[] = [
  {
    id: "starter-1",
    title: "Morning walk and hydration",
    dueTime: "7:00 AM",
    priority: "medium",
    category: "health",
    completed: false,
    createdAt: Date.now() - 3600000,
  },
  {
    id: "starter-2",
    title: "Review daily goals with Kaya",
    dueTime: "9:30 AM",
    priority: "high",
    category: "personal",
    completed: false,
    createdAt: Date.now() - 1800000,
  },
];

const QUICK_PROMPTS = [
  {
    label: "आज की मुख्य खबरें बताओ",
    prompt: "आज की भारत और दुनिया की मुख्य खबरें संक्षेप में बताओ।",
  },
  {
    label: "सकाळी ७ वाजता व्यायामाचा टास्क लाव",
    prompt: "उद्या सकाळी ७ वाजता व्यायामाचा टास्क माझ्या लिस्टमध्ये जोडून दे.",
  },
  {
    label: "5 minute chai timer",
    prompt: "Set a 5 minute timer for Chai.",
  },
  {
    label: "Daily productivity tip",
    prompt: "मुझे आज का दिन बेहतर और प्रोडक्टिव बनाने के लिए एक छोटा और असरदार सुझाव दो।",
  },
];

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [mobileTab, setMobileTab] = useState<"voice" | "chat" | "tasks">("voice");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [installSheetOpen, setInstallSheetOpen] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const isOnline = useOnlineStatus();
  const { isInstalled } = usePWAInstall();

  const [preferences, setPreferences] = useState<KayaPreferences>(() => ({
    ...DEFAULT_PREFS,
    ...loadFromStorage<Partial<KayaPreferences>>(STORAGE_KEYS.prefs, {}),
  }));

  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    loadFromStorage<ChatMessage[]>(STORAGE_KEYS.messages, [])
  );

  const [tasks, setTasks] = useState<DailyTask[]>(() =>
    loadFromStorage<DailyTask[]>(STORAGE_KEYS.tasks, INITIAL_TASKS)
  );

  const [notes, setNotes] = useState<QuickNote[]>(() =>
    loadFromStorage<QuickNote[]>(STORAGE_KEYS.notes, [])
  );

  const [timers, setTimers] = useState<ActiveTimer[]>([]);

  // Sync dark mode class on <html> and mobile browser theme-color
  useEffect(() => {
    const root = document.documentElement;
    if (preferences.darkMode) {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        "content",
        preferences.darkMode ? "#070B12" : "#F8FAFC"
      );
    }
  }, [preferences.darkMode]);

  // Persist user data in localStorage
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.prefs, JSON.stringify(preferences));
  }, [preferences]);

  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEYS.messages,
      JSON.stringify(messages.slice(-60))
    );
  }, [messages]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
  }, [tasks]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes));
  }, [notes]);

  // Countdown tick for active timers
  useEffect(() => {
    const hasRunning = timers.some((t) => t.isRunning && !t.completed);
    if (!hasRunning) return;

    const interval = window.setInterval(() => {
      setTimers((prev) =>
        prev.map((timer) => {
          if (!timer.isRunning || timer.completed) return timer;
          if (timer.remainingSeconds <= 1) {
            playTimerChime();
            return {
              ...timer,
              remainingSeconds: 0,
              isRunning: false,
              completed: true,
            };
          }
          return { ...timer, remainingSeconds: timer.remainingSeconds - 1 };
        })
      );
    }, 1000);

    return () => window.clearInterval(interval);
  }, [timers]);

  const handleAddMessages = useCallback((newMsgs: ChatMessage[]) => {
    setMessages((prev) => [...prev, ...newMsgs]);
  }, []);

  // Execute tool calls requested by Kaya in either Live Voice or Chat mode
  const handleExecuteActions = useCallback(
    (actions: AssistantAction[]): string[] => {
      const summaries: string[] = [];

      for (const action of actions) {
        if (action.type === "addTask") {
          const title = String(action.payload.title || "").trim();
          if (!title) continue;
          const dueTime = action.payload.dueTime
            ? String(action.payload.dueTime)
            : undefined;
          const rawPriority = String(action.payload.priority || "medium");
          const priority =
            rawPriority === "high" || rawPriority === "low"
              ? rawPriority
              : "medium";
          const rawCategory = String(action.payload.category || "personal");
          const category =
            rawCategory === "work" ||
            rawCategory === "health" ||
            rawCategory === "errand"
              ? rawCategory
              : "personal";

          setTasks((prev) => [
            {
              id: crypto.randomUUID(),
              title,
              dueTime,
              priority,
              category,
              completed: false,
              createdAt: Date.now(),
            },
            ...prev,
          ]);
          summaries.push(
            `Added task: ${title}${dueTime ? ` (${dueTime})` : ""}`
          );
        } else if (action.type === "completeTask") {
          const query = String(action.payload.taskQuery || "")
            .toLowerCase()
            .trim();
          if (!query) continue;
          setTasks((prev) =>
            prev.map((t) =>
              t.title.toLowerCase().includes(query)
                ? { ...t, completed: true }
                : t
            )
          );
          summaries.push(`Completed task matching "${query}"`);
        } else if (action.type === "saveNote") {
          const title = String(action.payload.title || "Note").trim();
          const content = String(action.payload.content || "").trim();
          if (!content) continue;
          setNotes((prev) => [
            {
              id: crypto.randomUUID(),
              title,
              content,
              createdAt: Date.now(),
            },
            ...prev,
          ]);
          summaries.push(`Saved note: ${title}`);
        } else if (action.type === "setTimer") {
          const label = String(action.payload.label || "Timer").trim();
          const duration = Math.max(
            5,
            Math.round(Number(action.payload.durationSeconds) || 60)
          );
          setTimers((prev) => [
            {
              id: crypto.randomUUID(),
              label,
              durationSeconds: duration,
              remainingSeconds: duration,
              isRunning: true,
              completed: false,
            },
            ...prev,
          ]);
          const mins = Math.floor(duration / 60);
          const secs = duration % 60;
          const formatted =
            mins > 0
              ? `${mins}m${secs > 0 ? ` ${secs}s` : ""}`
              : `${secs}s`;
          summaries.push(`Started timer: ${label} (${formatted})`);
        }
      }

      return summaries;
    },
    []
  );

  const {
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
  } = useKayaVoice({
    preferences,
    messages,
    tasks,
    notes,
    onAddMessages: handleAddMessages,
    onExecuteActions: handleExecuteActions,
    onError: setErrorBanner,
  });

  const handleUpdatePreferences = (patch: Partial<KayaPreferences>) => {
    setPreferences((prev) => ({ ...prev, ...patch }));
  };

  const handleClearMemory = () => {
    setMessages([]);
    localStorage.removeItem(STORAGE_KEYS.messages);
  };

  const handleManualAddTask = (title: string, dueTime?: string) => {
    setTasks((prev) => [
      {
        id: crypto.randomUUID(),
        title,
        dueTime,
        priority: "medium",
        category: "personal",
        completed: false,
        createdAt: Date.now(),
      },
      ...prev,
    ]);
  };

  const handleToggleTask = (id: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === id ? { ...t, completed: !t.completed } : t))
    );
  };

  const handleDeleteTask = (id: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== id));
  };

  const handleManualAddNote = (title: string, content: string) => {
    setNotes((prev) => [
      {
        id: crypto.randomUUID(),
        title,
        content,
        createdAt: Date.now(),
      },
      ...prev,
    ]);
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  const handleToggleTimer = (id: string) => {
    setTimers((prev) =>
      prev.map((t) => (t.id === id ? { ...t, isRunning: !t.isRunning } : t))
    );
  };

  const handleDismissTimer = (id: string) => {
    setTimers((prev) => prev.filter((t) => t.id !== id));
  };

  const pendingTaskCount = tasks.filter((t) => !t.completed).length;
  const latestAssistantMsg = [...messages]
    .reverse()
    .find((m) => m.role === "assistant");

  const greetingText = (() => {
    const hour = new Date().getHours();
    const nameSuffix = preferences.userName.trim()
      ? `, ${preferences.userName.trim()}`
      : "";
    if (hour < 12) return `Good morning${nameSuffix}`;
    if (hour < 17) return `Good afternoon${nameSuffix}`;
    return `Good evening${nameSuffix}`;
  })();

  const languageSummary =
    preferences.language === "hi"
      ? "हिन्दी"
      : preferences.language === "mr"
      ? "मराठी"
      : preferences.language === "en"
      ? "English"
      : "Hindi · Marathi · English";

  return (
    <div className="min-h-dvh h-dvh flex flex-col bg-slate-50 dark:bg-[#070B12] text-slate-900 dark:text-slate-100 overflow-hidden transition-colors duration-200">
      {/* Top Bar: Clean 3-zone Desktop Contract / Compact Mobile App Bar */}
      <header className="shrink-0 h-14 lg:h-16 px-4 lg:px-8 flex items-center justify-between gap-8 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#090F1A]/85 backdrop-blur-md z-30 pt-safe">
        {/* Zone 1: Single-element wordmark */}
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setMobileTab("voice");
          }}
          className="font-display text-xl font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0"
        >
          Kaya
        </a>

        {/* Zone 2: Desktop concise single-line nav links */}
        <nav
          aria-label="Primary"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300"
        >
          <button
            type="button"
            onClick={() => setMobileTab("voice")}
            className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Voice Studio
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("chat")}
            className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Conversation
          </button>
          <button
            type="button"
            onClick={() => setMobileTab("tasks")}
            className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Daily Tasks
          </button>
          <button
            type="button"
            onClick={() => setInstallSheetOpen(true)}
            className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Android APK
          </button>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="hover:text-slate-950 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Preferences
          </button>
        </nav>

        {/* Mobile Center Title */}
        <span className="lg:hidden text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
          {languageSummary}
        </span>

        {/* Zone 3: Single Primary Action (Desktop: Start/End Voice; Mobile: Preferences) */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() =>
              isLiveActive ? stopLiveSession() : void startLiveSession()
            }
            className={`hidden lg:inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isLiveActive
                ? "bg-rose-600 text-white hover:bg-rose-700"
                : "bg-sky-600 text-white hover:bg-sky-500"
            }`}
          >
            {isLiveActive ? (
              <>
                <PhoneOff className="w-4 h-4" />
                <span>End Voice</span>
              </>
            ) : (
              <>
                <Radio className="w-4 h-4" />
                <span>Start Voice</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            aria-label="Open Kaya preferences"
            className="lg:hidden min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Error Toast Banner */}
      <AnimatePresence>
        {errorBanner && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16 }}
            role="alert"
            className="shrink-0 px-4 lg:px-8 py-2.5 bg-rose-50 dark:bg-rose-950/60 border-b border-rose-200 dark:border-rose-900/70 flex items-center justify-between gap-3"
          >
            <p className="text-xs sm:text-sm font-medium text-rose-800 dark:text-rose-200">
              {errorBanner}
            </p>
            <button
              type="button"
              onClick={() => setErrorBanner(null)}
              aria-label="Dismiss error"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center text-rose-600 dark:text-rose-300 hover:text-rose-900 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Responsive Workspace:
          Mobile -> Single active tab view optimized for thumb reach
          Desktop (lg+) -> Full 3-column spatial studio (Voice Core | Live Chat | Daily Organizer) */}
      <main className="flex-1 min-h-0 max-w-7xl w-full mx-auto lg:grid lg:grid-cols-12 lg:gap-0 overflow-hidden">
        {/* Column 1: JARVIS Voice Core */}
        <section
          aria-label="Kaya Voice Interface"
          className={`${
            mobileTab === "voice" ? "flex" : "hidden"
          } lg:flex lg:col-span-4 xl:col-span-4 flex-col justify-between h-full min-h-0 overflow-y-auto kaya-scroll px-5 py-5 lg:py-6 lg:border-r lg:border-slate-200/80 lg:dark:border-slate-800/80`}
        >
          {/* Top Greeting & Quiet Metadata */}
          <div className="text-center lg:text-left">
            <h1 className="font-display text-2xl sm:text-[26px] font-semibold tracking-tight text-slate-900 dark:text-white text-balance">
              {greetingText}
            </h1>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {languageSummary} · Voice {preferences.voiceName}
            </p>
          </div>

          {/* Focal Anchor: Kaya Orbital Core + Live Subtitle */}
          <div className="my-auto py-4 flex flex-col items-center">
            <KayaOrb
              state={assistantState}
              audioLevelRef={audioLevelRef}
              darkMode={preferences.darkMode}
              isLiveActive={isLiveActive}
              onPress={() =>
                isLiveActive ? stopLiveSession() : void startLiveSession()
              }
            />

            {/* Live Subtitle / Last Reply Preview */}
            <div className="mt-5 w-full max-w-sm min-h-[52px] text-center px-2">
              {liveKayaTranscript ? (
                <p className="text-sm text-slate-900 dark:text-slate-100 leading-relaxed line-clamp-3">
                  {liveKayaTranscript}
                </p>
              ) : liveUserTranscript ? (
                <p className="text-sm text-sky-700 dark:text-sky-300 leading-relaxed line-clamp-2">
                  “{liveUserTranscript}”
                </p>
              ) : latestAssistantMsg ? (
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                  {latestAssistantMsg.text}
                </p>
              ) : (
                <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed">
                  नमस्ते! मैं काया हूँ। मुझसे हिंदी, मराठी या English में बात करें।
                </p>
              )}
            </div>

            {/* Active Timer Strip inside Voice Screen for Mobile visibility */}
            {timers.length > 0 && (
              <div className="mt-3 flex flex-wrap justify-center gap-2">
                {timers.slice(0, 2).map((t) => {
                  const m = Math.floor(t.remainingSeconds / 60);
                  const s = t.remainingSeconds % 60;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setMobileTab("tasks")}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-medium bg-sky-50 dark:bg-sky-500/15 text-sky-800 dark:text-sky-200 border border-sky-200/70 dark:border-sky-500/25 cursor-pointer"
                    >
                      <span>{t.label}</span>
                      <span className="font-mono tabular-nums font-semibold">
                        {t.completed
                          ? "Done"
                          : `${String(m).padStart(2, "0")}:${String(s).padStart(
                              2,
                              "0"
                            )}`}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Ergonomic Thumb Zone Controls & Quick Voice Prompts */}
          <div className="space-y-4">
            {/* Primary Voice Control Bar */}
            <div className="flex items-center justify-center gap-3">
              {isLiveActive ? (
                <>
                  <button
                    type="button"
                    onClick={() => setIsMuted(!isMuted)}
                    className={`min-h-[48px] px-4 rounded-2xl flex items-center justify-center gap-2 text-sm font-medium transition-colors cursor-pointer ${
                      isMuted
                        ? "bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30"
                        : "bg-slate-200/80 dark:bg-[#131C2E] text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-[#1A263D]"
                    }`}
                  >
                    {isMuted ? (
                      <>
                        <MicOff className="w-4 h-4" />
                        <span>Unmute</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" />
                        <span>Mute</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={stopLiveSession}
                    className="flex-1 max-w-[200px] min-h-[48px] px-5 rounded-2xl flex items-center justify-center gap-2 text-sm font-semibold bg-rose-600 text-white hover:bg-rose-700 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <PhoneOff className="w-4 h-4" />
                    <span>End Voice</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => void startLiveSession()}
                    disabled={assistantState === "connecting"}
                    className="flex-1 max-w-[210px] min-h-[48px] px-5 rounded-2xl flex items-center justify-center gap-2 text-sm font-semibold bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-50 active:scale-[0.98] transition-all cursor-pointer"
                  >
                    <Radio className="w-4 h-4" />
                    <span>
                      {assistantState === "connecting"
                        ? "Connecting…"
                        : "Live Voice"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void toggleQuickVoice()}
                    className={`min-h-[48px] px-4 rounded-2xl flex items-center justify-center gap-2 text-sm font-medium transition-colors cursor-pointer ${
                      assistantState === "recording"
                        ? "bg-rose-600 text-white hover:bg-rose-700"
                        : "bg-slate-200/80 dark:bg-[#131C2E] text-slate-800 dark:text-slate-100 hover:bg-slate-200 dark:hover:bg-[#1A263D]"
                    }`}
                  >
                    {assistantState === "recording" ? (
                      <>
                        <Square className="w-4 h-4 fill-current" />
                        <span>Send</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4" />
                        <span>Quick Ask</span>
                      </>
                    )}
                  </button>
                </>
              )}
            </div>

            {/* Quick Multilingual Starter Actions */}
            <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800/70">
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
                Try asking Kaya
              </p>
              <div className="grid grid-cols-2 gap-2">
                {QUICK_PROMPTS.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => void sendTextMessage(item.prompt, "text")}
                    disabled={assistantState === "thinking"}
                    className="text-left px-3 py-2.5 min-h-[44px] rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0E1624] border border-slate-200/80 dark:border-slate-800/90 hover:border-sky-500/50 dark:hover:border-sky-500/40 transition-colors line-clamp-2 cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {!isInstalled && (
                <button
                  type="button"
                  onClick={() => setInstallSheetOpen(true)}
                  className="mt-2.5 w-full min-h-[44px] px-3.5 rounded-xl flex items-center justify-center gap-2 text-xs font-medium text-sky-700 dark:text-sky-300 bg-sky-50/80 dark:bg-sky-500/10 border border-sky-200/70 dark:border-sky-500/20 hover:bg-sky-100/80 dark:hover:bg-sky-500/15 transition-colors cursor-pointer"
                >
                  <Smartphone className="w-4 h-4 shrink-0" />
                  <span>Install Kaya on Android / Get APK</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Column 2: Synced Conversation Memory & Text Chat */}
        <section
          aria-label="Conversation History"
          className={`${
            mobileTab === "chat" ? "flex" : "hidden"
          } lg:flex lg:col-span-5 xl:col-span-5 flex-col h-full min-h-0 bg-slate-50/50 dark:bg-[#080D16] lg:border-r lg:border-slate-200/80 lg:dark:border-slate-800/80`}
        >
          <div className="hidden lg:flex shrink-0 items-center justify-between px-5 py-3.5 border-b border-slate-200/80 dark:border-slate-800/80">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Conversation Memory
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {messages.length} messages · Search enabled
              </p>
            </div>
          </div>

          <div className="flex-1 min-h-0">
            <ChatPanel
              messages={messages}
              liveUserTranscript={liveUserTranscript}
              liveKayaTranscript={liveKayaTranscript}
              assistantState={assistantState}
              speakingMessageId={speakingMessageId}
              onSendMessage={(text) => void sendTextMessage(text, "text")}
              onSpeakMessage={(text, id) => void speakText(text, id)}
              onStopSpeaking={stopWavPlayback}
              onToggleQuickVoice={() => void toggleQuickVoice()}
            />
          </div>
        </section>

        {/* Column 3: Daily Tasks, Notes & Active Timers */}
        <section
          aria-label="Daily Tasks and Notes"
          className={`${
            mobileTab === "tasks" ? "flex" : "hidden"
          } lg:flex lg:col-span-3 xl:col-span-3 flex-col h-full min-h-0 bg-white/60 dark:bg-[#090F1A]`}
        >
          <TasksPanel
            tasks={tasks}
            notes={notes}
            timers={timers}
            onAddTask={handleManualAddTask}
            onToggleTask={handleToggleTask}
            onDeleteTask={handleDeleteTask}
            onAddNote={handleManualAddNote}
            onDeleteNote={handleDeleteNote}
            onToggleTimer={handleToggleTimer}
            onDismissTimer={handleDismissTimer}
          />
        </section>
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (Compact 56px height to respect 15% sticky budget) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden shrink-0 grid grid-cols-3 items-center h-14 pb-safe bg-white/95 dark:bg-[#090F1A]/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800/80 z-30"
      >
        <button
          type="button"
          onClick={() => setMobileTab("voice")}
          className={`flex flex-col items-center justify-center min-h-[48px] transition-colors cursor-pointer ${
            mobileTab === "voice"
              ? "text-sky-600 dark:text-sky-400"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <Radio className="w-5 h-5" />
          <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">
            Voice
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileTab("chat")}
          className={`flex flex-col items-center justify-center min-h-[48px] transition-colors cursor-pointer ${
            mobileTab === "chat"
              ? "text-sky-600 dark:text-sky-400"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <MessageSquare className="w-5 h-5" />
          <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">
            Chat
          </span>
        </button>

        <button
          type="button"
          onClick={() => setMobileTab("tasks")}
          className={`flex flex-col items-center justify-center min-h-[48px] transition-colors cursor-pointer ${
            mobileTab === "tasks"
              ? "text-sky-600 dark:text-sky-400"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <CheckSquare className="w-5 h-5" />
          <span className="text-[11px] font-medium mt-0.5 whitespace-nowrap">
            Tasks{pendingTaskCount > 0 ? ` (${pendingTaskCount})` : ""}
          </span>
        </button>
      </nav>

      {/* Offline Connectivity Banner */}
      {!isOnline && (
        <div
          role="status"
          className="fixed bottom-16 lg:bottom-5 left-4 z-40 flex items-center gap-2 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-medium text-white shadow-lg"
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>Offline — saved tasks and conversation history remain available</span>
        </div>
      )}

      {/* Preferences Bottom Sheet / Modal */}
      <SettingsSheet
        open={settingsOpen}
        preferences={preferences}
        onClose={() => setSettingsOpen(false)}
        onChangePreferences={handleUpdatePreferences}
        onClearMemory={handleClearMemory}
        onOpenInstall={() => setInstallSheetOpen(true)}
      />

      {/* Android Install & APK Packaging Sheet */}
      <InstallAppSheet
        open={installSheetOpen}
        onClose={() => setInstallSheetOpen(false)}
      />
    </div>
  );
}

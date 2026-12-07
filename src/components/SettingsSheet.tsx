import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Moon, Smartphone, Sun, Trash2, X } from "lucide-react";
import type { KayaPreferences, LanguageMode, VoiceOption } from "../types";

interface SettingsSheetProps {
  open: boolean;
  preferences: KayaPreferences;
  onClose: () => void;
  onChangePreferences: (patch: Partial<KayaPreferences>) => void;
  onClearMemory: () => void;
  onOpenInstall: () => void;
}

const LANGUAGES: Array<{ value: LanguageMode; label: string; hint: string }> = [
  { value: "auto", label: "Auto (Hindi Default)", hint: "Hindi, Marathi & English" },
  { value: "hi", label: "हिन्दी", hint: "Always reply in Hindi" },
  { value: "mr", label: "मराठी", hint: "Always reply in Marathi" },
  { value: "en", label: "English", hint: "Always reply in English" },
];

const VOICES: Array<{ value: VoiceOption; label: string; desc: string }> = [
  {
    value: "Kore",
    label: "Kore",
    desc: "Warm, clear natural female voice",
  },
  {
    value: "Zephyr",
    label: "Zephyr",
    desc: "Soft, calm conversational female voice",
  },
];

export const SettingsSheet: React.FC<SettingsSheetProps> = ({
  open,
  preferences,
  onClose,
  onChangePreferences,
  onClearMemory,
  onOpenInstall,
}) => {
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kaya-settings-title"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          />

          {/* Bottom Sheet on Mobile / Dialog on Desktop */}
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full sm:max-w-md max-h-[88vh] overflow-y-auto kaya-scroll rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0D1421] border-t sm:border border-slate-200 dark:border-slate-800 shadow-2xl pb-safe"
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mt-3" />

            <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-200/80 dark:border-slate-800/80">
              <h2
                id="kaya-settings-title"
                className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
              >
                Kaya Preferences
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close preferences"
                className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-6">
              {/* Personal Name */}
              <div>
                <label
                  htmlFor="kaya-user-name"
                  className="block text-sm font-medium text-slate-900 dark:text-slate-100 mb-2"
                >
                  Your Name
                </label>
                <input
                  id="kaya-user-name"
                  type="text"
                  value={preferences.userName}
                  onChange={(e) =>
                    onChangePreferences({ userName: e.target.value })
                  }
                  placeholder="How should Kaya address you?"
                  className="w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-slate-100 dark:bg-[#131D2E] text-slate-900 dark:text-slate-100 placeholder:text-slate-500 dark:placeholder:text-slate-400 border border-slate-200/70 dark:border-slate-800 focus:border-sky-500 focus:outline-none"
                />
              </div>

              {/* Language Preference */}
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mb-2">
                  Response Language
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {LANGUAGES.map((lang) => {
                    const active = preferences.language === lang.value;
                    return (
                      <button
                        key={lang.value}
                        type="button"
                        onClick={() =>
                          onChangePreferences({ language: lang.value })
                        }
                        className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? "bg-sky-50 dark:bg-sky-500/15 border-sky-500 text-slate-900 dark:text-white"
                            : "bg-slate-50 dark:bg-[#111927] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700"
                        }`}
                      >
                        <div className="text-sm font-semibold">{lang.label}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {lang.hint}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Female Voice Selection */}
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mb-2">
                  Kaya Voice Tone
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {VOICES.map((voice) => {
                    const active = preferences.voiceName === voice.value;
                    return (
                      <button
                        key={voice.value}
                        type="button"
                        onClick={() =>
                          onChangePreferences({ voiceName: voice.value })
                        }
                        className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                          active
                            ? "bg-sky-50 dark:bg-sky-500/15 border-sky-500 text-slate-900 dark:text-white"
                            : "bg-slate-50 dark:bg-[#111927] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-700"
                        }`}
                      >
                        <div className="text-sm font-semibold">{voice.label}</div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {voice.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Auto-Speak Text Replies Toggle */}
              <div className="flex items-center justify-between gap-4 py-1">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    Speak Text Replies Automatically
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Kaya reads her text answers aloud in her natural voice
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.autoSpeakReplies}
                  onClick={() =>
                    onChangePreferences({
                      autoSpeakReplies: !preferences.autoSpeakReplies,
                    })
                  }
                  className={`relative w-12 h-7 rounded-full transition-colors shrink-0 cursor-pointer ${
                    preferences.autoSpeakReplies
                      ? "bg-sky-600"
                      : "bg-slate-300 dark:bg-slate-700"
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-white shadow-xs transition-transform duration-150 ${
                      preferences.autoSpeakReplies
                        ? "translate-x-6"
                        : "translate-x-1"
                    }`}
                  />
                </button>
              </div>

              {/* Appearance Mode */}
              <div>
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100 mb-2">
                  Appearance
                </p>
                <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-[#111927]">
                  <button
                    type="button"
                    onClick={() => onChangePreferences({ darkMode: true })}
                    className={`min-h-[42px] rounded-lg flex items-center justify-center gap-2 text-sm font-medium transition-colors cursor-pointer ${
                      preferences.darkMode
                        ? "bg-white dark:bg-[#1A2538] text-slate-900 dark:text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    <Moon className="w-4 h-4" />
                    <span>Dark</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangePreferences({ darkMode: false })}
                    className={`min-h-[42px] rounded-lg flex items-center justify-center gap-2 text-sm font-medium transition-colors cursor-pointer ${
                      !preferences.darkMode
                        ? "bg-white dark:bg-[#1A2538] text-slate-900 dark:text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-400"
                    }`}
                  >
                    <Sun className="w-4 h-4" />
                    <span>Light</span>
                  </button>
                </div>
              </div>

              {/* Install / Android APK */}
              <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800/80">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenInstall();
                  }}
                  className="w-full min-h-[44px] px-4 rounded-xl flex items-center justify-center gap-2 text-sm font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/10 hover:bg-sky-100 dark:hover:bg-sky-500/20 transition-colors cursor-pointer"
                >
                  <Smartphone className="w-4 h-4" />
                  <span>Install App / Android APK</span>
                </button>
              </div>

              {/* Memory Management */}
              <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800/80">
                {!confirmClear ? (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="w-full min-h-[44px] px-4 rounded-xl flex items-center justify-center gap-2 text-sm font-medium text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10 hover:bg-rose-100 dark:hover:bg-rose-500/20 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Clear Conversation History</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onClearMemory();
                        setConfirmClear(false);
                      }}
                      className="flex-1 min-h-[44px] px-4 rounded-xl text-sm font-medium bg-rose-600 text-white hover:bg-rose-700 transition-colors cursor-pointer"
                    >
                      Confirm Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="flex-1 min-h-[44px] px-4 rounded-xl text-sm font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

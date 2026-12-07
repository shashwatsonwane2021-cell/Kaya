import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Smartphone,
  X,
} from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface InstallAppSheetProps {
  open: boolean;
  onClose: () => void;
}

export const InstallAppSheet: React.FC<InstallAppSheetProps> = ({
  open,
  onClose,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [installSuccess, setInstallSuccess] = useState(false);

  const appUrl =
    typeof window !== "undefined" ? window.location.origin : "";

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(appUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDirectInstall = async () => {
    const ok = await install();
    if (ok) {
      setInstallSuccess(true);
    }
  };

  const downloadZipUrl = `/api/android-project?appUrl=${encodeURIComponent(
    appUrl
  )}`;

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="kaya-apk-title"
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
          />

          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative z-10 w-full sm:max-w-lg max-h-[88vh] overflow-y-auto kaya-scroll rounded-t-3xl sm:rounded-3xl bg-white dark:bg-[#0D1421] border-t sm:border border-slate-200 dark:border-slate-800 shadow-2xl pb-safe"
          >
            <div className="sm:hidden w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto mt-3" />

            <div className="flex items-center justify-between px-5 pt-4 pb-3 border-b border-slate-200/80 dark:border-slate-800/80">
              <div>
                <h2
                  id="kaya-apk-title"
                  className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100"
                >
                  Install Kaya on Android
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Direct Android app install and APK packaging options
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close install dialog"
                className="min-h-[44px] min-w-[44px] -mr-2 rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* Option 1: Instant Android App Install (PWA) */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111927] border border-slate-200/80 dark:border-slate-800">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      1. Install Directly on Phone (Fastest)
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                      Installs Kaya onto your Android home screen in full-screen
                      standalone app mode with its own launcher icon and full
                      microphone voice support.
                    </p>
                  </div>
                </div>

                <div className="mt-3">
                  {isInstalled || installSuccess ? (
                    <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                      Kaya is already installed as an app on this device.
                    </p>
                  ) : isInstallable ? (
                    <button
                      type="button"
                      onClick={() => void handleDirectInstall()}
                      className="w-full min-h-[44px] px-4 rounded-xl flex items-center justify-center gap-2 text-sm font-semibold bg-sky-600 text-white hover:bg-sky-500 transition-colors cursor-pointer"
                    >
                      <Smartphone className="w-4 h-4" />
                      <span>Install App Now</span>
                    </button>
                  ) : isIOS ? (
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      On iPhone / iPad: tap the <strong>Share</strong> button in
                      Safari, then choose <strong>Add to Home Screen</strong>.
                    </p>
                  ) : (
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      Open this URL in <strong>Chrome on Android</strong>, tap
                      the menu (<strong>⋮</strong>), and select{" "}
                      <strong>Install app</strong> or{" "}
                      <strong>Add to Home screen</strong>.
                    </p>
                  )}
                </div>
              </div>

              {/* Option 2: Download Ready-to-Build Android Studio APK Project */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111927] border border-slate-200/80 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  2. Download Android Studio APK Project (.zip)
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Includes Kotlin source, Gradle config, Kaya app icon, and
                  pre-wired Android{" "}
                  <span className="font-mono">RECORD_AUDIO</span> microphone
                  permissions. Open in Android Studio and click{" "}
                  <strong>Build → Build APK(s)</strong> to compile{" "}
                  <span className="font-mono">app-debug.apk</span>.
                </p>

                <a
                  href={downloadZipUrl}
                  download="kaya-android-apk.zip"
                  className="mt-3 w-full min-h-[44px] px-4 rounded-xl flex items-center justify-center gap-2 text-sm font-semibold bg-slate-900 text-white hover:bg-slate-800 dark:bg-sky-600 dark:hover:bg-sky-500 transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Android APK Project (.zip)</span>
                </a>
              </div>

              {/* Option 3: Online Signed APK via PWABuilder */}
              <div className="p-4 rounded-2xl bg-slate-50 dark:bg-[#111927] border border-slate-200/80 dark:border-slate-800">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  3. Generate Signed .apk Online (No Android Studio)
                </h3>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  Kaya now includes a compliant Web App Manifest, Service
                  Worker, and maskable PNG icons. Copy your app URL and paste it
                  into PWABuilder to download a compiled Android{" "}
                  <span className="font-mono">.apk</span> directly.
                </p>

                <div className="mt-3 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyUrl()}
                    className="flex-1 min-h-[44px] px-3.5 rounded-xl flex items-center justify-center gap-2 text-xs font-semibold bg-white dark:bg-[#192437] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:border-sky-500/60 transition-colors cursor-pointer"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-500" />
                        <span>URL Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Copy App URL</span>
                      </>
                    )}
                  </button>

                  <a
                    href="https://www.pwabuilder.com/"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[44px] px-4 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-500/15 hover:bg-sky-100 dark:hover:bg-sky-500/25 transition-colors whitespace-nowrap"
                  >
                    <span>PWABuilder</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

# Kaya — Android APK Project

This ready-to-build Android project wraps your hosted **Kaya** AI assistant into an installable `.apk` file with native Android microphone permissions (`RECORD_AUDIO`) pre-wired for Kaya's real-time Hindi/Marathi/English voice conversations.

## Option 1 — Build `.apk` in Android Studio (Recommended)
1. Unzip this folder on your computer.
2. Open **Android Studio** → **Open** → select the `kaya-android-apk` folder.
3. Wait for Gradle Sync to finish.
4. Click **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
5. Copy `app/build/outputs/apk/debug/app-debug.apk` to your Android phone and install it.

## Option 2 — Build a Signed `.apk` Online with PWABuilder (No Android Studio Needed)
Because Kaya is a full Progressive Web App (PWA) with a Web App Manifest, Service Worker, and maskable PNG icons:
1. Open [https://www.pwabuilder.com](https://www.pwabuilder.com).
2. Paste your hosted Kaya App URL: `__KAYA_APP_URL__`
3. Click **Package for Stores → Android → Generate Package** to download a ready-to-install `.apk`.

## Option 3 — Install Directly on Android Chrome (Zero Downloads)
Open `__KAYA_APP_URL__` in Chrome on your Android phone and tap **Install App** inside Kaya (or Chrome menu `⋮` → **Install app**).

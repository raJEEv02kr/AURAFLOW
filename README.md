# AuraFlow — Smart Background Task Manager

AuraFlow is an application-specific background task scheduler, constraint policy engine, and worker execution monitor built with React, TypeScript, Vite, and Tailwind CSS, structured for both PWA deployment and native Android APK packaging via Capacitor.

## Core Architecture

- **Deterministic Policy & Aging Scheduler (`src/engine/policyEngine.ts`)**: Evaluates background jobs against target application concurrency caps, global worker pool limits, network requirements (`Any`, `Unmetered / Wi-Fi`, `Offline Allowed`), battery thresholds, AC charging requirements, Power Saver mode, cooldown timers, and maintenance windows. Uses wait-time priority aging to prevent starvation of low-priority tasks.
- **Per-Session Isolated Persistence (`src/utils/storage.ts`)**: Isolates target applications, background task specs, policy simulator state, and execution logs in `localStorage` under `auraflow_bg_manager_<sessionId>`.
- **Mobile & WebView Readiness**: Uses relative Vite asset paths (`base: './'`), safe-area CSS insets (`env(safe-area-inset-*)`), `public/manifest.webmanifest` with maskable icons, and feature-detected browser telemetry (`navigator.onLine`, `navigator.getBattery`, `navigator.connection`) with safe fallbacks.

## Local Development & Web Build

```bash
npm install
npm run dev
```

Build the production web bundle into `dist/`:

```bash
npm run build
```

## Packaging as an Android APK (Capacitor + Gradle)

1. Install Capacitor CLI and Android platform dependencies (if not already present in your local packaging environment):

```bash
npm install @capacitor/core
npm install -D @capacitor/cli @capacitor/android
```

2. Build the web assets so `dist/` is up to date:

```bash
npm run build
```

3. Initialize or verify Capacitor using the preconfigured `capacitor.config.json` (`appId: "com.auraflow.bgmanager"`, `appName: "AuraFlow"`, `webDir: "dist"`), then add the Android project and sync assets:

```bash
npx cap add android
npx cap sync android
```

4. Build the Android APK via Gradle or Android Studio:

- **Command line (Debug or Release APK)**:

```bash
cd android
./gradlew assembleDebug
# or for signed release builds:
./gradlew assembleRelease
```

- **Android Studio**:

```bash
npx cap open android
```

Then select **Build > Build Bundle(s) / APK(s) > Build APK(s)** inside Android Studio.

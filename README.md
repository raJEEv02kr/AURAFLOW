# AURAFLOW

**AURAFLOW** is a smart background task manager built to schedule, monitor, and govern application-specific background jobs and worker queues. Rather than functioning as a personal to-do list or daily routine planner, it implements system-style background task management—combining deterministic priority scoring with wait-aging, resource and network constraint evaluation, concurrency slot allocation, execution diagnostics, and a standalone Android APK packaged via Capacitor.

---

## Key Features

* **Application & Worker Registry:** Register and manage target applications and worker modules with concurrency caps, active/paused states, and full create, edit, clone, enable/disable, and immediate dispatch controls.
* **Constraint-Aware Scheduling Engine:** Evaluate background jobs against network state (`Wi-Fi`, `Cellular`, `Offline`), battery thresholds, charging status, power-saver mode, and maintenance windows so eligible jobs execute when conditions are satisfied and defer cleanly when blocked.
* **Deterministic Priority & Wait-Aging Queue:** Rank queued jobs using base priority weight plus wait-time aging to prevent low-priority background tasks from starving under sustained load.
* **Worker Slot Allocation & Execution Telemetry:** Monitor active worker slots in real time, track elapsed runtime, retry backoff transitions, and completion reliability, and inspect detailed diagnostic logs with JSON export and sample-dataset reset controls.
* **Isolated Operator Sessions:** Maintain separate workspace configurations, app registries, policies, and execution logs across isolated operator profiles in local storage.
* **Native Android Packaging (Capacitor):** Packages the compiled web bundle into a standalone Android `.apk` (`com.auraflow.bgmanager`) that runs natively without a browser URL bar.

---

## Tech Stack

* **Frontend:** React, TypeScript, Vite, Tailwind CSS
* **Native Mobile Runtime:** Capacitor (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`)
* **Android Build & Signing Toolchain:** Gradle, Android SDK Build-Tools (`zipalign`, `apksigner`), OpenJDK 21

---

## Getting Started (Local Development)

### 1. Clone the Repository
```bash
git clone https://github.com/raJEEv02kr/AURAFLOW.git
cd AURAFLOW
```

### 2. Install Dependencies
```bash
npm install --legacy-peer-deps
```

### 3. Start the Local Development Server
```bash
npm run dev
```

### 4. Build the Production Bundle
```bash
npm run build
```

---

## Building and Signing the Android APK

### 1. Sync Web Assets into the Android Project
```bash
npx cap sync android
```

### 2. Compile the Release APK
```bash
cd android
./gradlew assembleRelease
```

### 3. Align and Sign the APK
```bash
zipalign -v -p 4 \
  app/build/outputs/apk/release/app-release-unsigned.apk \
  app/build/outputs/apk/release/app-release-aligned.apk

apksigner sign \
  --ks /path/to/your/release.keystore \
  --ks-key-alias <your-key-alias> \
  --out ../AURAFLOW-release.apk \
  app/build/outputs/apk/release/app-release-aligned.apk
```

---

## Downloading and Installing on an Android Phone

To install **AURAFLOW** directly on an Android device from this repository:

1. Open the **Releases** section on the right sidebar of this GitHub repository (do **not** use **Code > Download ZIP**, which downloads raw source code rather than an Android installer).
2. Under **Assets** in the latest release (`v1.0.0`), tap **`AURAFLOW-release.apk`** to download the installer package to your Android phone.
3. Open **`AURAFLOW-release.apk`** from your phone's **Downloads** folder or notification shade.
4. When prompted by Android, enable **Install unknown apps** for your browser or file manager, then tap **Install**.
5. Open **AURAFLOW** from your home screen or app drawer once installation completes.

*(Alternative via USB with `adb` debugging enabled:)*
```bash
adb install -r AURAFLOW-release.apk
```

---

## License

This project is licensed under the [MIT License](./LICENSE).

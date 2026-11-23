# Installation (Windows 11 + VS Code)

## 1. Prerequisites
- Node.js 20 LTS or newer: https://nodejs.org  (check: `node -v`, `npm -v`)
- Git, VS Code, Android Studio (SDK + an emulator, or a real phone with USB debugging)
- JDK 17 (bundled with Android Studio) and `ANDROID_HOME` set (Android Studio → SDK Manager shows the path)

## 2. Backend
```
cd backend
npm install
copy .env.example .env      # then edit .env
npm test                    # should print ALL BACKEND TESTS PASSED
npm start                   # http://localhost:4000/api/health
```
`.env` keys: `JWT_SECRET` (required in production), `ANTHROPIC_API_KEY` or `OPENAI_API_KEY` (AI), `YOUTUBE_API_KEY` (YouTube search).
API keys live ONLY on the server, never in the app.

## 3. Mobile
```
cd mobile
npm install
npx expo install --fix      # aligns every Expo package to your SDK
npx tsc --noEmit            # type check
npx expo run:android        # builds a dev build (needed for background audio, notifications)
```
- Android emulator reaches your PC at `http://10.0.2.2:4000` (default in app).
- Real phone: use your PC LAN IP (e.g. `http://192.168.1.10:4000`) in the login screen / Settings → Server URL, same Wi-Fi, allow port 4000 in Windows Firewall.
- Expo Go works for most screens, but background audio and media permissions need the dev build.

## 4. APK / AAB
```
npm i -g eas-cli
eas login
eas build -p android --profile preview      # APK
eas build -p android --profile production   # AAB for Play Store
```
Deploy the backend to a public HTTPS host and set the server URL before building for others.

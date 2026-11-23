# ONCO PERSONAL OS

Android personal-management app (React Native + Expo + TypeScript) with a **Node.js (Express) REST backend**.

```
onco-personal-os/
├── backend/   Node.js API: JWT auth, CRUD for every module, sync, AI + YouTube proxies (SQLite)
├── mobile/    Expo app: offline-first SQLite, 5 tabs + secondary screens
└── docs/      INSTALLATION, ARCHITECTURE, DATABASE_SCHEMA, API_DOCUMENTATION, DEVELOPMENT_ROADMAP
```

## Quick start
1. Backend: `cd backend && npm install && copy .env.example .env && npm start` (API on http://localhost:4000)
2. Mobile: `cd mobile && npm install && npx expo install --fix && npx expo run:android`
See `docs/INSTALLATION.md` for Windows 11 + VS Code details.

## Modules
Dashboard · Tasks · Finance (ETB) · Notes · Calendar · Learning · Projects · AI Assistant · Files · Music (local + YouTube) · Profile/Security · Settings.

## Honest status
See `docs/DEVELOPMENT_ROADMAP.md` for what is complete, and what still needs work (rich-text editor, voice input, lock-screen controls, i18n, PostgreSQL, APK build).

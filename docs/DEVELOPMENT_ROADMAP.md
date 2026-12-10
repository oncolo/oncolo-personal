# Status & roadmap

## Done (verified)
- Backend: auth/sessions, all CRUD, sync with LWW, AI + YouTube proxies — `npm test` passes.
- Mobile: TypeScript strict type-check passes; Android bundle builds with Metro (1264 modules).
- Offline-first storage, sync, backup/restore (JSON), dark/light theme, biometric lock, dashboard widgets toggle, reminders (local notifications).
- Tasks, Finance (ETB, charts, month/year report, budgets, savings goals), Notes, Calendar (day/week/month, recurrence, task deadlines), Learning, Projects, Files, AI chat + history, Music (local player, playlists, favorites, recents, now-playing, mini-player, YouTube search + official embed).

## NOT verified on a device yet
This was built and type-checked/bundled in a sandbox, not run on a phone. Expect small runtime fixes. Test each module and report issues.

## Not implemented yet
1. Rich-text editor and note attachments (notes are plain multi-line text).
2. Voice input for the AI assistant (needs a speech-recognition library + dev build).
3. Lock-screen / notification media controls (depends on expo-audio version; guarded call is in `PlayerContext.tsx`). Album artwork uses a placeholder.
4. Language switching (English only), Amharic translation not added.
5. PostgreSQL production setup (schema is portable; driver swap needed), API docs are Markdown not OpenAPI.
6. File preview: images in-app; PDFs/others open via the system share/open sheet.
7. Study timer (use the "+25 min" button), study schedule (use Calendar events).
8. EAS APK/AAB build (commands in INSTALLATION.md; needs your Expo account).

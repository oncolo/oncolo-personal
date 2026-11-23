# Architecture

**Offline-first.** The app always reads/writes the local SQLite database (expo-sqlite). Every row has `updated_at`, `deleted` (soft delete) and `dirty`. When signed in, `sync()` pushes dirty rows then pulls server changes.

**Conflict resolution:** last-write-wins by `updated_at`. The server rejects stale writes (HTTP 409 on single PUT; `conflicts` array on `/sync/push`) and the client adopts the server version. A local unsynced edit is never overwritten by a pull.

**Mobile (`mobile/`)**
- `app/` Expo Router screens: `(tabs)` Home/Tasks/Music/Finance/Profile; `module/[name]` notes, calendar, learning, projects, budgets, savings; `ai`, `files`, `settings`, `player`, `login`.
- `src/components/CrudScreen.tsx` reusable list+form (search, filter, add/edit/delete) used by most modules, configured in `src/moduleConfigs.tsx`.
- `src/db.ts` SQLite layer · `src/sync.ts` · `src/api.ts` (JWT, auto refresh, tokens in SecureStore) · `src/auth.tsx` · `src/theme.tsx` · `src/music/*`.
- Music: `PlayerContext` (local files, expo-audio) and `YouTubeModal` (official embed) are **separate systems**; opening YouTube pauses local playback.

**Backend (`backend/`)** Express, better-sqlite3, JWT access token (15 min) + rotating refresh token (30 days) bound to a server-side session (revocable). Generic CRUD router per resource; `/sync`; `/ai/chat` and `/youtube/search` proxies keep API keys server-side. helmet, CORS, rate limits, input validation, central error handler.

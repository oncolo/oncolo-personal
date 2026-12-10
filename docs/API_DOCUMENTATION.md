# API (base: `/api`, JSON)
Auth header: `Authorization: Bearer <accessToken>`. Errors: `{ "error": "message" }`.

## Auth
- `POST /auth/register` {email, password≥8, name} → {user, tokens}
- `POST /auth/login` {email, password} → {user, tokens}
- `POST /auth/refresh` {refreshToken} → {tokens}  (rotates refresh token)
- `POST /auth/logout` · `GET|PATCH /auth/me` · `POST /auth/change-password` {currentPassword, newPassword}
- `GET /auth/sessions` · `DELETE /auth/sessions/:id`

## Resources
`tasks, transactions, budgets, goals, notes, events, courses, projects, playlists, music-items, ai-messages, files`
- `GET /<r>?since=<ms>` · `GET /<r>/:id` · `POST /<r>` · `PUT /<r>/:id` (upsert, 409 if server is newer) · `DELETE /<r>/:id` (soft)

## Sync
- `GET /sync/pull?since=<serverMs>` → {now, changes:{table:[rows]}}
- `POST /sync/push` {changes:{table:[rows]}} → {now, applied, conflicts}

## AI / YouTube
- `POST /ai/chat` {messages:[{role,content}], system?} → {reply}  (503 if no key configured)
- `GET /youtube/search?q=` → {items:[{id,title,channel,thumbnail}]}  (429 on quota; search only, no audio download)

`GET /api/health`, `GET /api/docs` (endpoint list). Tests: `npm test` in `backend/`.

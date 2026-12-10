# Database schema

Server tables (SQLite; same shape on the device). Resource tables share: `id TEXT PK` (UUID), `user_id` (server only), `updated_at` (ms), `synced_at` (server only), `deleted` (0/1); device adds `dirty`.

| Table | Columns |
|---|---|
| users | id, email (unique), name, password_hash (bcrypt), created_at |
| sessions | id, user_id, refresh_hash (sha256), device, created_at, expires_at |
| tasks | title, description, priority, status, category, tags, due_date, reminder_at, progress |
| transactions | type (income/expense), amount, category, note, date, currency (ETB) |
| budgets | month (YYYY-MM), category, amount |
| goals | name, target, saved, deadline |
| notes | title, content, category, tags, favorite |
| events | title, description, start_at, end_at, recurrence, reminder_at |
| courses | title, provider, status, progress, minutes_studied, notes |
| projects | name, description, status, progress, deadline, tech_stack, repo_url |
| playlists | name, tracks (JSON array) |
| music_items | kind (fav/recent/search/saved), source (local/youtube), ref, title, artist, thumbnail |
| ai_messages | role, content, conversation_id |
| files | name, uri, mime, size, category (metadata only; file bytes stay on device) |

Column list is defined once in `backend/src/resources.json` (copy in `mobile/resources.json` — keep both identical).
PostgreSQL: port the same columns with typed columns (TEXT/NUMERIC/BIGINT) and replace `better-sqlite3` with `pg`; not included yet.

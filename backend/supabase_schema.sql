-- ONCO PERSONAL OS - Supabase / PostgreSQL Database Schema
-- Run this in your Supabase project: Dashboard -> SQL Editor -> New Query -> Run

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users Table
CREATE TABLE IF NOT EXISTS public.users (
  id BIGSERIAL PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  name TEXT,
  password_hash TEXT NOT NULL,
  created_at BIGINT NOT NULL
);

-- 2. Sessions Table
CREATE TABLE IF NOT EXISTS public.sessions (
  id TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  refresh_hash TEXT NOT NULL,
  device TEXT,
  created_at BIGINT NOT NULL,
  expires_at BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON public.sessions(user_id);

-- 3. Tasks Table
CREATE TABLE IF NOT EXISTS public.tasks (
  id TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  priority TEXT DEFAULT 'medium',
  status TEXT DEFAULT 'todo',
  category TEXT,
  tags TEXT,
  due_date TEXT,
  reminder_at BIGINT,
  progress NUMERIC DEFAULT 0,
  updated_at BIGINT NOT NULL,
  synced_at BIGINT NOT NULL,
  deleted SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_tasks_sync ON public.tasks(user_id, synced_at);

-- 4. Transactions Table
CREATE TABLE IF NOT EXISTS public.transactions (
  id TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  category TEXT,
  note TEXT,
  date TEXT,
  currency TEXT DEFAULT 'ETB',
  updated_at BIGINT NOT NULL,
  synced_at BIGINT NOT NULL,
  deleted SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_transactions_sync ON public.transactions(user_id, synced_at);

-- 5. Budgets Table
CREATE TABLE IF NOT EXISTS public.budgets (
  id TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  month TEXT NOT NULL,
  category TEXT NOT NULL,
  amount NUMERIC NOT NULL,
  updated_at BIGINT NOT NULL,
  synced_at BIGINT NOT NULL,
  deleted SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_budgets_sync ON public.budgets(user_id, synced_at);

-- 6. Goals Table
CREATE TABLE IF NOT EXISTS public.goals (
  id TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  target NUMERIC NOT NULL,
  saved NUMERIC DEFAULT 0,
  deadline TEXT,
  updated_at BIGINT NOT NULL,
  synced_at BIGINT NOT NULL,
  deleted SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_goals_sync ON public.goals(user_id, synced_at);

-- 7. Notes Table
CREATE TABLE IF NOT EXISTS public.notes (
  id TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  content TEXT,
  category TEXT,
  tags TEXT,
  favorite SMALLINT DEFAULT 0,
  updated_at BIGINT NOT NULL,
  synced_at BIGINT NOT NULL,
  deleted SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_notes_sync ON public.notes(user_id, synced_at);

-- 8. Events Table
CREATE TABLE IF NOT EXISTS public.events (
  id TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  start_at BIGINT NOT NULL,
  end_at BIGINT NOT NULL,
  recurrence TEXT,
  reminder_at BIGINT,
  updated_at BIGINT NOT NULL,
  synced_at BIGINT NOT NULL,
  deleted SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_events_sync ON public.events(user_id, synced_at);

-- 9. Courses Table
CREATE TABLE IF NOT EXISTS public.courses (
  id TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  provider TEXT,
  status TEXT DEFAULT 'enrolled',
  progress NUMERIC DEFAULT 0,
  minutes_studied NUMERIC DEFAULT 0,
  notes TEXT,
  updated_at BIGINT NOT NULL,
  synced_at BIGINT NOT NULL,
  deleted SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_courses_sync ON public.courses(user_id, synced_at);

-- 10. Projects Table
CREATE TABLE IF NOT EXISTS public.projects (
  id TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  status TEXT DEFAULT 'active',
  progress NUMERIC DEFAULT 0,
  deadline TEXT,
  tech_stack TEXT,
  repo_url TEXT,
  updated_at BIGINT NOT NULL,
  synced_at BIGINT NOT NULL,
  deleted SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_projects_sync ON public.projects(user_id, synced_at);

-- 11. Playlists Table
CREATE TABLE IF NOT EXISTS public.playlists (
  id TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  tracks JSONB DEFAULT '[]'::jsonb,
  updated_at BIGINT NOT NULL,
  synced_at BIGINT NOT NULL,
  deleted SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_playlists_sync ON public.playlists(user_id, synced_at);

-- 12. Music Items Table
CREATE TABLE IF NOT EXISTS public.music_items (
  id TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  source TEXT NOT NULL,
  ref TEXT NOT NULL,
  title TEXT NOT NULL,
  artist TEXT,
  thumbnail TEXT,
  updated_at BIGINT NOT NULL,
  synced_at BIGINT NOT NULL,
  deleted SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_music_items_sync ON public.music_items(user_id, synced_at);

-- 13. AI Messages Table
CREATE TABLE IF NOT EXISTS public.ai_messages (
  id TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  content TEXT NOT NULL,
  conversation_id TEXT,
  updated_at BIGINT NOT NULL,
  synced_at BIGINT NOT NULL,
  deleted SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_ai_messages_sync ON public.ai_messages(user_id, synced_at);

-- 14. Files Table
CREATE TABLE IF NOT EXISTS public.files (
  id TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  uri TEXT NOT NULL,
  mime TEXT,
  size BIGINT,
  category TEXT,
  updated_at BIGINT NOT NULL,
  synced_at BIGINT NOT NULL,
  deleted SMALLINT NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_files_sync ON public.files(user_id, synced_at);

-- Enable Row Level Security (RLS)
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.playlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.music_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;

-- Allow backend full access (works with both publishable key and service_role key)
CREATE POLICY all_users ON public.users FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_sessions ON public.sessions FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_tasks ON public.tasks FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_transactions ON public.transactions FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_budgets ON public.budgets FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_goals ON public.goals FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_notes ON public.notes FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_events ON public.events FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_courses ON public.courses FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_projects ON public.projects FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_playlists ON public.playlists FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_music_items ON public.music_items FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_ai_messages ON public.ai_messages FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_files ON public.files FOR ALL TO public USING (true) WITH CHECK (true);

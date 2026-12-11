-- Gursha Restaurant — Supabase Schema
-- Supabase Dashboard → SQL Editor → New Query → Run

-- Menu
CREATE TABLE IF NOT EXISTS public.menu (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  desc TEXT,
  price NUMERIC NOT NULL DEFAULT 0,
  cat TEXT NOT NULL DEFAULT 'Main',
  image TEXT,
  available BOOLEAN NOT NULL DEFAULT true,
  featured BOOLEAN NOT NULL DEFAULT false
);

-- Orders
CREATE TABLE IF NOT EXISTS public.orders (
  id TEXT PRIMARY KEY,
  no INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL,
  phone TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'pickup',
  address TEXT,
  note TEXT,
  items JSONB NOT NULL DEFAULT '[]',
  total NUMERIC NOT NULL DEFAULT 0,
  "deliveryFee" NUMERIC NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'new',
  "kitchenNote" TEXT,
  at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Settings
CREATE TABLE IF NOT EXISTS public.settings (
  id INTEGER PRIMARY KEY DEFAULT 1,
  "isOpen" BOOLEAN NOT NULL DEFAULT true,
  "closedMessage" TEXT,
  "deliveryEnabled" BOOLEAN NOT NULL DEFAULT true,
  "deliveryFee" NUMERIC NOT NULL DEFAULT 0,
  "prepMinutes" INTEGER NOT NULL DEFAULT 25,
  hours TEXT,
  address TEXT,
  phone TEXT,
  banner TEXT
);
INSERT INTO public.settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- Admin
CREATE TABLE IF NOT EXISTS public.admin (
  id INTEGER PRIMARY KEY DEFAULT 1,
  username TEXT NOT NULL DEFAULT 'admin',
  "displayName" TEXT,
  role TEXT,
  avatar TEXT,
  "passwordHash" TEXT NOT NULL DEFAULT ''
);
INSERT INTO public.admin (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- Reactions
CREATE TABLE IF NOT EXISTS public.reactions (
  id TEXT PRIMARY KEY,
  menu_id TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('like', 'dislike')),
  session_id TEXT NOT NULL,
  at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_reactions_menu ON public.reactions(menu_id);

-- Reviews
CREATE TABLE IF NOT EXISTS public.reviews (
  id TEXT PRIMARY KEY,
  menu_id TEXT NOT NULL,
  menu_name TEXT,
  body TEXT NOT NULL,
  rating NUMERIC CHECK (rating >= 1 AND rating <= 5),
  at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_reviews_menu ON public.reviews(menu_id);

-- Average ratings (auto-updated via trigger)
CREATE TABLE IF NOT EXISTS public.average_ratings (
  menu_id TEXT PRIMARY KEY,
  menu_name TEXT,
  avg_rating NUMERIC(3,2) NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Function: recalculate average when review inserted/deleted
CREATE OR REPLACE FUNCTION update_average_rating()
RETURNS TRIGGER AS $$
DECLARE
  v_menu_id TEXT;
  v_menu_name TEXT;
  v_avg NUMERIC;
  v_count INTEGER;
BEGIN
  IF TG_OP = 'DELETE' THEN
    v_menu_id := OLD.menu_id;
    v_menu_name := OLD.menu_name;
  ELSE
    v_menu_id := NEW.menu_id;
    v_menu_name := NEW.menu_name;
  END IF;

  SELECT COALESCE(AVG(rating), 0), COUNT(*)
    INTO v_avg, v_count
    FROM public.reviews
    WHERE menu_id = v_menu_id AND rating IS NOT NULL;

  INSERT INTO public.average_ratings (menu_id, menu_name, avg_rating, review_count, updated_at)
    VALUES (v_menu_id, v_menu_name, ROUND(v_avg, 2), v_count, now())
    ON CONFLICT (menu_id) DO UPDATE
      SET avg_rating = ROUND(EXCLUDED.avg_rating, 2),
          review_count = EXCLUDED.review_count,
          updated_at = now();

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_avg_rating ON public.reviews;
CREATE TRIGGER trg_avg_rating
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION update_average_rating();

-- RLS: enable but allow all (public restaurant site)
ALTER TABLE public.menu ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.average_ratings ENABLE ROW LEVEL SECURITY;

CREATE POLICY all_menu ON public.menu FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_orders ON public.orders FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_settings ON public.settings FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_admin ON public.admin FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_reactions ON public.reactions FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_reviews ON public.reviews FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY all_average_ratings ON public.average_ratings FOR ALL TO public USING (true) WITH CHECK (true);

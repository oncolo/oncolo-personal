-- Gursha — Average Ratings Migration
-- ቀደም ሲል reviews table ስለተፈጠረ ይህን ብቻ ሂድ
-- Supabase Dashboard → SQL Editor → New Query → Run

-- 1. reviews table ላይ rating column ጨምር (ካለ ምንም አያደርግም)
ALTER TABLE public.reviews ADD COLUMN IF NOT EXISTS rating NUMERIC CHECK (rating >= 1 AND rating <= 5);

-- 2. average_ratings table ፍጠር
CREATE TABLE IF NOT EXISTS public.average_ratings (
  menu_id TEXT PRIMARY KEY,
  menu_name TEXT,
  avg_rating NUMERIC(3,2) NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. RLS
ALTER TABLE public.average_ratings ENABLE ROW LEVEL SECURITY;
CREATE POLICY all_average_ratings ON public.average_ratings FOR ALL TO public USING (true) WITH CHECK (true);

-- 4. Function: review insert/update/delete ሲሆን average ይሰላል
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
      SET avg_rating    = ROUND(EXCLUDED.avg_rating, 2),
          review_count  = EXCLUDED.review_count,
          updated_at    = now();

  RETURN NULL;
END;
$$ LANGUAGE plpgsql;

-- 5. Trigger
DROP TRIGGER IF EXISTS trg_avg_rating ON public.reviews;
CREATE TRIGGER trg_avg_rating
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION update_average_rating();

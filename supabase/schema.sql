-- ============================================================
-- POS Inventory Catalog — Supabase Schema & Storage Setup
-- Run this once in your Supabase Dashboard -> SQL Editor
-- ============================================================

-- 1. Admin accounts table
CREATE TABLE IF NOT EXISTS public.admins (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_admins_username_lower
  ON public.admins (LOWER(username));

-- 2. Server-side sessions table (HttpOnly cookie backed)
CREATE TABLE IF NOT EXISTS public.sessions (
  token_hash TEXT PRIMARY KEY,
  admin_id BIGINT NOT NULL REFERENCES public.admins(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_expires
  ON public.sessions (expires_at);

-- 3. Inventory items table (strictly no quantity, no buying price; all info optional)
CREATE TABLE IF NOT EXISTS public.items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name TEXT,
  description TEXT,
  price_per_item DOUBLE PRECISION,
  price_per_box DOUBLE PRECISION,
  category TEXT,
  image_url TEXT,
  image_path TEXT,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_items_visible
  ON public.items (is_visible);

CREATE INDEX IF NOT EXISTS idx_items_category
  ON public.items (category);

-- 4. Store header & display settings (single row id = 1)
CREATE TABLE IF NOT EXISTS public.store_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  store_name TEXT NOT NULL DEFAULT 'Our Catalog',
  store_name_ar TEXT NOT NULL DEFAULT 'كتالوج المنتجات',
  store_subtitle TEXT NOT NULL DEFAULT '',
  store_subtitle_ar TEXT NOT NULL DEFAULT '',
  currency_symbol TEXT NOT NULL DEFAULT '$',
  currency_position TEXT NOT NULL DEFAULT 'before',
  whatsapp_number TEXT NOT NULL DEFAULT '',
  phone_number TEXT NOT NULL DEFAULT '',
  default_language TEXT NOT NULL DEFAULT 'en',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.store_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

-- 5. Lock down direct public PostgREST access (backend uses service_role key)
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

-- 6. Create public storage bucket for item photos
INSERT INTO storage.buckets (id, name, public)
VALUES ('item-images', 'item-images', TRUE)
ON CONFLICT (id) DO UPDATE SET public = TRUE;

-- Allow anyone to view uploaded item images via CDN URL
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = 'Public read access for item images'
  ) THEN
    CREATE POLICY "Public read access for item images"
      ON storage.objects
      FOR SELECT
      USING (bucket_id = 'item-images');
  END IF;
END
$$;

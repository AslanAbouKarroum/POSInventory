-- ============================================================
-- POS Inventory Catalog (Multi-Store) — Supabase Schema & Storage
-- Run this once in your Supabase Dashboard -> SQL Editor
-- ============================================================

-- 1. Stores table (one row per store owner's storefront)
CREATE TABLE IF NOT EXISTS public.stores (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug TEXT NOT NULL,
  store_name TEXT NOT NULL DEFAULT 'Our Catalog',
  store_name_ar TEXT NOT NULL DEFAULT 'كتالوج المنتجات',
  store_subtitle TEXT NOT NULL DEFAULT '',
  store_subtitle_ar TEXT NOT NULL DEFAULT '',
  currency_symbol TEXT NOT NULL DEFAULT '$',
  currency_position TEXT NOT NULL DEFAULT 'before'
    CHECK (currency_position IN ('before', 'after')),
  exchange_rates JSONB NOT NULL DEFAULT '{}'::jsonb,
  whatsapp_number TEXT NOT NULL DEFAULT '',
  phone_number TEXT NOT NULL DEFAULT '',
  default_language TEXT NOT NULL DEFAULT 'en'
    CHECK (default_language IN ('en', 'ar')),
  saved_categories TEXT[] NOT NULL DEFAULT '{}',
  enable_orders BOOLEAN NOT NULL DEFAULT TRUE,
  box_unit_label TEXT NOT NULL DEFAULT 'Box',
  box_unit_label_ar TEXT NOT NULL DEFAULT 'صندوق',
  item_unit_label TEXT NOT NULL DEFAULT 'Pcs',
  item_unit_label_ar TEXT NOT NULL DEFAULT 'حبة',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_stores_slug_lower
  ON public.stores (LOWER(slug));

-- 2. Admin accounts (role = 'super_admin' | 'store_owner')
CREATE TABLE IF NOT EXISTS public.admins (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'store_owner'
    CHECK (role IN ('super_admin', 'store_owner')),
  store_id BIGINT REFERENCES public.stores(id) ON DELETE CASCADE,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_admin_role_store CHECK (
    (role = 'super_admin' AND store_id IS NULL) OR
    (role = 'store_owner' AND store_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_admins_username_lower
  ON public.admins (LOWER(username));

CREATE INDEX IF NOT EXISTS idx_admins_store_id
  ON public.admins (store_id);

-- 3. Server-side sessions table (HttpOnly cookie backed)
CREATE TABLE IF NOT EXISTS public.sessions (
  token_hash TEXT PRIMARY KEY,
  admin_id BIGINT NOT NULL REFERENCES public.admins(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_admin_id
  ON public.sessions (admin_id);

CREATE INDEX IF NOT EXISTS idx_sessions_expires
  ON public.sessions (expires_at);

-- 4. Inventory items table (scoped per store; strictly no quantity, no buying price)
CREATE TABLE IF NOT EXISTS public.items (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  store_id BIGINT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  name TEXT,
  description TEXT,
  price_per_item DOUBLE PRECISION,
  price_per_box DOUBLE PRECISION,
  currency TEXT,
  item_currency TEXT,
  box_currency TEXT,
  capacity TEXT,
  category TEXT,
  image_url TEXT,
  image_path TEXT,
  is_visible BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_items_store_visible_id
  ON public.items (store_id, is_visible, id DESC);

CREATE INDEX IF NOT EXISTS idx_items_store_category
  ON public.items (store_id, category);

-- 5. Client orders table (scoped per store)
CREATE TABLE IF NOT EXISTS public.orders (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  store_id BIGINT NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL DEFAULT '',
  customer_note TEXT NOT NULL DEFAULT '',
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'completed')),
  edit_token_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_store_created
  ON public.orders (store_id, created_at DESC);

-- 6. Lock down direct public PostgREST access (backend uses service_role key)
ALTER TABLE public.stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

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

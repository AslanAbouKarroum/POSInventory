# POS Catalog Hub (Multi-Store)

A multi-store, bilingual (**English + Arabic / RTL**) digital inventory catalog platform for POS shop owners — powered by **Supabase** (PostgreSQL + Storage) and deployable on **Vercel** or **Render**.

## How It Works (Routes)

- **`/` — Landing & Unified Sign In**: Clean bilingual landing page with a unified Account Name & Password login card. Automatically routes Super Admins to `/super-admin` and Store Owners to `/admin`.
- **`/super-admin` — Super Admin Portal**:
  - Create store accounts with a unique URL slug (e.g., `/s/ahmed-market`) and owner credentials.
  - Activate or suspend stores anytime (suspending immediately hides the store's public catalog and revokes the owner's session).
  - Edit store details, reset owner passwords, copy any store's client link, or delete a store (including automatic cleanup of its images in Supabase Storage).
- **`/admin` — Store Owner Dashboard**:
  - Strictly isolated to the logged-in owner's store.
  - Post and edit items — every field is optional (1 picture, name, price per 1 item, price per 1 box, description, category). Strictly **no quantity** and **no buying price**.
  - Client-side automatic photo optimization (resizes large phone photos to WebP/JPEG ~100–150 KB before upload to save Supabase Storage space).
  - One-click **Show / Hide** toggle per item, **Copy Client Link** button (`/s/<store-slug>`), and customizable Store Header settings (store name EN/AR, subtitle, currency, WhatsApp/phone, default language).
- **`/s/<store-slug>` — Shareable Client Catalog**:
  - Mobile-first storefront showing only that store's visible items, with search, category filter chips, item detail modal, and optional WhatsApp / Phone contact buttons.

## Requirements

- Node.js **v20+** (Vercel pinned to `22.x`)
- A [Supabase](https://supabase.com) project

---

## Step 1: Set Up Supabase

1. Open your Supabase project → **SQL Editor** → **New Query**, paste the full contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**.
2. Go to **Project Settings** → **API Keys** and copy:
   - **Project URL** → `SUPABASE_URL`
   - **Secret key** (`sb_secret_...`) or legacy **`service_role`** key → `SUPABASE_SERVICE_ROLE_KEY` *(server-only, never put in frontend code)*

---

## Step 2: Run Locally

```bash
npm run install:all
cp .env.example .env
# Fill in SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env
npm run dev
```

- Landing & Sign In: `http://localhost:5173/`
- Super Admin: `http://localhost:5173/super-admin`
- Store Owner Admin: `http://localhost:5173/admin`
- Public Store Link: `http://localhost:5173/s/<store-slug>`

### Initial Super Admin Login
On first API request (if no Super Admin exists), one is created from `SUPER_ADMIN_USERNAME` / `SUPER_ADMIN_PASSWORD` (falling back to `ADMIN_USERNAME` / `ADMIN_PASSWORD`, or `superadmin` / `admin123`). Update your password under **Super Admin → My Account** after signing in.

---

## Step 3: Deploy Online (Vercel or Render)

### Option A: Vercel (Recommended)
1. Push to GitHub and import the repository in [vercel.com](https://vercel.com) with **Root Directory** left empty (`./`) and **Framework Preset** set to **Other**.
2. Add Environment Variables:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_STORAGE_BUCKET` = `item-images`
   - `SUPER_ADMIN_USERNAME`
   - `SUPER_ADMIN_PASSWORD`
3. Deploy!

### Option B: Render
1. Push to GitHub and create a Web Service (or Blueprint using [`render.yaml`](./render.yaml)).
2. **Build Command**: `npm run install:all && npm run build`
3. **Start Command**: `npm start`
4. Add the same environment variables (`NODE_ENV=production`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`, `SUPER_ADMIN_USERNAME`, `SUPER_ADMIN_PASSWORD`).

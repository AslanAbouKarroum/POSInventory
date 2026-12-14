# POS Inventory Catalog

A lightweight, shareable bilingual (**English + Arabic / RTL**) product catalog web app for POS shop owners, paired with a password-protected Admin Portal — powered by **Supabase** (PostgreSQL + Storage) for 100% free-tier hosting on **Vercel** or **Render**.

## Features

- **Shareable Client Catalog (`/`)**:
  - Displays only visible inventory items — strictly **no quantity** and **no buying price**.
  - Every item field is **optional**: 1 picture, item name, price per 1 item, price per 1 box, description, and category. Cards adapt cleanly even when a picture or price is omitted.
  - Instant search, optional category filter chips, full-detail item modal, and optional WhatsApp / Phone contact buttons.
  - Full **English & Arabic (RTL)** toggle with configurable default language.
- **Admin Portal (`/admin`)**:
  - Account name & password authentication (`scrypt` password hashing + `HttpOnly` sessions stored in Supabase + login rate limiting).
  - Post and edit items with drag-and-drop image upload (up to 4 MB, JPG/PNG/WebP/GIF/AVIF) stored in Supabase Storage CDN.
  - One-click **Show / Hide** toggle per item (hide unavailable products without deleting them).
  - **Copy Client Link** button to share directly via WhatsApp or SMS.
  - **Store & Account Settings**: customize store name (EN/AR), subtitle, currency symbol & placement, WhatsApp/phone number, default language, and update admin username/password.

## Requirements

- Node.js **v20+**
- A free [Supabase](https://supabase.com) account

---

## Step 1: Set Up Supabase (Free Tier — ~2 minutes)

1. Go to [supabase.com](https://supabase.com) and create a new project (free tier).
2. Open **SQL Editor** → **New Query**, paste the full contents of [`supabase/schema.sql`](./supabase/schema.sql), and click **Run**.
   - This creates the `admins`, `sessions`, `items`, and `store_settings` tables, enables Row Level Security (blocking direct public database access), and creates the public `item-images` Storage bucket.
3. Go to **Project Settings** → **API** and copy:
   - **Project URL** → `SUPABASE_URL`
   - **service_role** secret key → `SUPABASE_SERVICE_ROLE_KEY` *(keep this secret — server-only, never put it in client code)*

---

## Step 2: Run Locally

1. Install dependencies:
   ```bash
   npm run install:all
   ```
2. Copy `.env.example` to `.env` and fill in `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`:
   ```bash
   cp .env.example .env
   ```
3. Start the dev servers (API on `:3001` + Vite on `:5173`):
   ```bash
   npm run dev
   ```
   - Client Catalog: `http://localhost:5173/`
   - Admin Portal: `http://localhost:5173/admin`

### Default Admin Login

On the first API request (when `admins` is empty), an initial admin account is automatically created from `ADMIN_USERNAME` and `ADMIN_PASSWORD` (defaults to `admin` / `admin123`). Log in at `/admin` and change your credentials under **Store & Account**.

---

## Step 3: Free Online Hosting

### Option A: Vercel Free Tier (Recommended — fast, no cold sleep delays)

This repo already includes [`vercel.json`](./vercel.json) and [`api/index.js`](./api/index.js).

1. Push this project to a GitHub repository.
2. Go to [vercel.com](https://vercel.com) → **Add New Project** → import your repo.
3. Under **Environment Variables**, add:
   - `SUPABASE_URL` = your Supabase Project URL
   - `SUPABASE_SERVICE_ROLE_KEY` = your Supabase `service_role` key
   - `SUPABASE_STORAGE_BUCKET` = `item-images`
   - `ADMIN_USERNAME` = your initial admin username
   - `ADMIN_PASSWORD` = your initial strong admin password
   *(Vercel sets `NODE_ENV=production` automatically at runtime.)*
4. Click **Deploy**.
   - Share `https://your-app.vercel.app/` with clients.
   - Manage inventory at `https://your-app.vercel.app/admin`.

### Option B: Render Free Tier

This repo includes [`render.yaml`](./render.yaml).

1. Push this project to GitHub.
2. Go to [render.com](https://render.com) → **New** → **Web Service** (or **Blueprint** using `render.yaml`).
3. Configure (if creating manually):
   - **Build Command**: `npm run install:all && npm run build`
   - **Start Command**: `npm start`
   - **Plan**: Free
4. Add the same environment variables (`NODE_ENV`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_STORAGE_BUCKET`, `ADMIN_USERNAME`, `ADMIN_PASSWORD`) and deploy.

> **Tip:** Supabase free-tier projects pause after 7 days of complete inactivity. Visiting the catalog once a week (or pinging `/api/catalog` via a free uptime monitor like UptimeRobot) keeps it awake.

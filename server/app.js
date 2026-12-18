import 'dotenv/config';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ensureInitialized } from './supabase.js';
import publicRoutes from './routes/public.js';
import authRoutes from './routes/auth.js';
import adminItemsRoutes from './routes/items.js';
import adminSettingsRoutes from './routes/settings.js';
import adminOrdersRoutes from './routes/orders.js';
import superAdminRoutes from './routes/superAdmin.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const clientDistDir = path.resolve(__dirname, '../client/dist');

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Health check for hosting platforms (Vercel, Render, Railway)
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Lazily verify schema & ensure initial Super Admin exists on first API request
app.use('/api', async (_req, _res, next) => {
  try {
    await ensureInitialized();
    next();
  } catch (err) {
    next(err);
  }
});

// API routes
app.use('/api', publicRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/admin/items', adminItemsRoutes);
app.use('/api/admin/settings', adminSettingsRoutes);
app.use('/api/admin/orders', adminOrdersRoutes);
app.use('/api/super-admin', superAdminRoutes);

// Serve built React SPA when running as a standalone Node server (Render / VPS / local prod)
if (!process.env.VERCEL && fs.existsSync(clientDistDir)) {
  app.use(express.static(clientDistDir));

  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      return next();
    }
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

// Generic API error handler
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err);
  const status = err.statusCode || 500;
  res.status(status).json({
    error:
      status < 500 || process.env.NODE_ENV !== 'production'
        ? err.message || 'Internal server error'
        : 'Internal server error',
  });
});

export default app;

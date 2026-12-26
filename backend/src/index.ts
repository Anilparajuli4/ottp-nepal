import 'dotenv/config';
import path from 'path';
import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
// Forward rejected async Express 4 route promises to the global error handler
// eslint-disable-next-line @typescript-eslint/no-require-imports
const Layer = require('express/lib/router/layer') as {
  prototype: { handle_request: (req: Request, res: Response, next: NextFunction) => unknown };
};
Layer.prototype.handle_request = function (req: Request, res: Response, next: NextFunction) {
  const fn = (this as unknown as { handle: (req: Request, res: Response, next: NextFunction) => unknown }).handle;
  if (fn.length > 3) return next();
  try {
    return Promise.resolve(fn(req, res, next)).catch(next);
  } catch (err) {
    return next(err);
  }
};

import authRoutes from './routes/auth';
import catalogRoutes from './routes/catalog';
import orderRoutes from './routes/orders';
import adminRoutes from './routes/admin';

const app = express();
const port = Number(process.env.PORT) || 4000;

const allowedOrigins = Array.from(
  new Set([
    'https://subpasal.com',
    'https://www.subpasal.com',
    ...(process.env.FRONTEND_URL || 'http://localhost:3000')
      .split(',')
      .map((u) => u.trim().replace(/\/+$/, ''))
      .filter(Boolean),
  ])
);

app.use(
  cors({
    origin(origin, cb) {
      if (!origin) return cb(null, true);
      const clean = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes('*') || allowedOrigins.includes(clean)) {
        return cb(null, true);
      }
      return cb(new Error(`CORS blocked for origin: ${origin}`));
    },
  })
);
app.use(express.json());
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

app.get('/health', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/catalog', catalogRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin', adminRoutes);

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  if (res.headersSent) return;
  const errObj = typeof err === 'object' && err !== null ? (err as { name?: string; code?: string; message?: string }) : {};
  if (errObj.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: 'Image file is too large (max 4 MB)' });
  }
  const isDbInit = errObj.name === 'PrismaClientInitializationError';
  res.status(isDbInit ? 503 : 500).json({
    error: isDbInit
      ? 'Database is waking up or unreachable. Please try again in a moment.'
      : errObj.message || 'Internal server error',
  });
});

if (!process.env.VERCEL) {
  app.listen(port, () => {
    console.log(`SubPasal backend listening on http://localhost:${port}`);
  });
}

export default app;


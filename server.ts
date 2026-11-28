import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { isMongoConnected } from './server/config/db.ts';
import { dbStore } from './server/db/store.ts';
import { authRoutes } from './server/routes/authRoutes.ts';
import { analyticsRoutes, chatRoutes } from './server/routes/chatAndAnalyticsRoutes.ts';
import { clientRoutes } from './server/routes/clientRoutes.ts';
import { noteRoutes } from './server/routes/noteRoutes.ts';
import { paymentRoutes } from './server/routes/paymentRoutes.ts';
import { schedulingRoutes } from './server/routes/schedulingRoutes.ts';
import { therapistRoutes } from './server/routes/therapistRoutes.ts';
import { initSocketServer } from './server/sockets/chatSocket.ts';

async function bootstrap() {
  await dbStore.init();

  const app = express();
  const httpServer = http.createServer(app);

  // Attach Socket.io to the same HTTP server on port 3000
  initSocketServer(httpServer);

  app.use(
    cors({
      origin: (origin, callback) => callback(null, origin || true),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'unfazed-api',
      storage: isMongoConnected() ? 'mongodb' : 'local-json',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/therapists', therapistRoutes);
  app.use('/api/scheduling', schedulingRoutes);
  app.use('/api/clients', clientRoutes);
  app.use('/api/payments', paymentRoutes);
  app.use('/api/notes', noteRoutes);
  app.use('/api/chat', chatRoutes);
  app.use('/api/analytics', analyticsRoutes);

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Unfazed full-stack server running on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Failed to start Unfazed server:', err);
  process.exit(1);
});

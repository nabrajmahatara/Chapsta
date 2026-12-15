import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import dotenv from 'dotenv';
import { Server } from 'socket.io';
import { connectDB } from './config/db.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import followRoutes from './routes/follows.js';
import messageRoutes from './routes/messages.js';
import storyRoutes from './routes/stories.js';
import adminRoutes from './routes/admin.js';
import { registerSocketHandlers } from './sockets/socketHandler.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();
  const rawOrigins = process.env.CLIENT_URL || 'http://localhost:5173';
  const allowedOrigins = rawOrigins
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);

  const isOriginAllowed = (origin) => {
    if (!origin) return true;
    const clean = origin.replace(/\/$/, '');
    if (allowedOrigins.includes('*') || allowedOrigins.includes(clean)) return true;
    if (/^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(clean)) return true;
    return false;
  };

  app.use(
    cors({
      origin: (origin, cb) => {
        if (isOriginAllowed(origin)) {
          cb(null, true);
        } else {
          cb(new Error('Not allowed by CORS'));
        }
      },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '10mb' }));
  app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, app: 'Chapsta', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/follows', followRoutes);
  app.use('/api/messages', messageRoutes);
  app.use('/api/stories', storyRoutes);
  app.use('/api/admin', adminRoutes);

  app.use((err, _req, res, _next) => {
    res.status(err.status || 400).json({ error: err.message || 'Request failed' });
  });

  return app;
}

export function createServer() {
  const app = createApp();
  const server = http.createServer(app);
  const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim().replace(/\/$/, ''))
    .filter(Boolean);
  const io = new Server(server, {
    cors: {
      origin: (origin, cb) => {
        if (
          !origin ||
          allowedOrigins.includes('*') ||
          allowedOrigins.includes(origin.replace(/\/$/, '')) ||
          /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin)
        ) {
          cb(null, true);
        } else {
          cb(new Error('Not allowed by CORS'));
        }
      },
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      credentials: true,
    },
  });

  registerSocketHandlers(io);
  app.set('io', io);
  return { app, server, io };
}

if (process.env.NODE_ENV !== 'test') {
  const PORT = process.env.PORT || 5000;
  connectDB()
    .then(() => {
      const { server } = createServer();
      server.listen(PORT, () => {
        console.log(`Chapsta server running on http://localhost:${PORT}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start Chapsta server:', err);
      process.exit(1);
    });
}

import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { Server } from 'socket.io';
import { connectDB } from './config/db.js';
import User from './models/User.js';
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
  const allowedOrigin = process.env.CLIENT_URL || 'http://localhost:5173';

  app.use(cors({ origin: allowedOrigin, credentials: true }));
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
  const io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || 'http://localhost:5173',
      methods: ['GET', 'POST', 'PATCH', 'DELETE'],
      credentials: true,
    },
  });

  registerSocketHandlers(io);
  app.set('io', io);
  return { app, server, io };
}

async function ensureConfiguredAdmin() {
  const { ADMIN_USERNAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_USERNAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) return;

  const username = ADMIN_USERNAME.trim().toLowerCase();
  const email = ADMIN_EMAIL.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 10);

  await User.deleteMany({ role: 'admin', username: { $ne: username } });
  await User.findOneAndUpdate(
    { username },
    {
      username,
      email,
      passwordHash,
      displayName: ADMIN_USERNAME.trim(),
      role: 'admin',
      isVerified: true,
    },
    { upsert: true, new: true }
  );
  console.log(`Configured admin ready: @${username}`);
}

if (process.env.NODE_ENV !== 'test') {
  const PORT = process.env.PORT || 5000;
  connectDB()
    .then(async () => {
      await ensureConfiguredAdmin();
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

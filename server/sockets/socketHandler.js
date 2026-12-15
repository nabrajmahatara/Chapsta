import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { getJwtSecret } from '../middleware/authMiddleware.js';

export function registerSocketHandlers(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error('Authentication required'));
      }
      const decoded = jwt.verify(token, getJwtSecret());
      const user = await User.findById(decoded.id);
      if (!user) {
        return next(new Error('User not found'));
      }
      socket.user = user;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', async (socket) => {
    const userId = socket.user._id.toString();
    socket.join(`user:${userId}`);

    await User.findByIdAndUpdate(userId, { isOnline: true, lastSeen: new Date() }).catch(() => {});
    io.emit('user:presence', { userId, isOnline: true });

    socket.on('conversation:join', (conversationId) => {
      if (conversationId) {
        socket.join(`conv:${conversationId}`);
      }
    });

    socket.on('conversation:leave', (conversationId) => {
      if (conversationId) {
        socket.leave(`conv:${conversationId}`);
      }
    });

    socket.on('typing:start', ({ conversationId }) => {
      if (conversationId) {
        socket.to(`conv:${conversationId}`).emit('typing:update', {
          conversationId,
          userId,
          isTyping: true,
        });
      }
    });

    socket.on('typing:stop', ({ conversationId }) => {
      if (conversationId) {
        socket.to(`conv:${conversationId}`).emit('typing:update', {
          conversationId,
          userId,
          isTyping: false,
        });
      }
    });

    // WebRTC Call & Screen-Share Signaling
    socket.on('call:offer', ({ to, offer, callType }) => {
      if (!to || !offer) return;
      io.to(`user:${to}`).emit('call:incoming', {
        from: socket.user.toSafeJSON(),
        offer,
        callType: callType || 'video',
      });
    });

    socket.on('call:answer', ({ to, answer }) => {
      if (!to || !answer) return;
      io.to(`user:${to}`).emit('call:answered', { from: userId, answer });
    });

    socket.on('call:ice-candidate', ({ to, candidate }) => {
      if (!to || !candidate) return;
      io.to(`user:${to}`).emit('call:ice-candidate', { from: userId, candidate });
    });

    socket.on('call:reject', ({ to, reason }) => {
      if (!to) return;
      io.to(`user:${to}`).emit('call:rejected', { from: userId, reason: reason || 'declined' });
    });

    socket.on('call:end', ({ to }) => {
      if (!to) return;
      io.to(`user:${to}`).emit('call:ended', { from: userId });
    });

    socket.on('call:screen-toggle', ({ to, isSharing }) => {
      if (!to) return;
      io.to(`user:${to}`).emit('call:screen-toggle', { from: userId, isSharing });
    });

    socket.on('call:renegotiate', ({ to, offer }) => {
      if (!to || !offer) return;
      io.to(`user:${to}`).emit('call:renegotiate', { from: userId, offer });
    });

    socket.on('call:renegotiate-answer', ({ to, answer }) => {
      if (!to || !answer) return;
      io.to(`user:${to}`).emit('call:renegotiate-answer', { from: userId, answer });
    });

    socket.on('disconnect', async () => {
      await User.findByIdAndUpdate(userId, { isOnline: false, lastSeen: new Date() }).catch(
        () => {}
      );
      io.emit('user:presence', { userId, isOnline: false, lastSeen: new Date().toISOString() });
    });
  });
}

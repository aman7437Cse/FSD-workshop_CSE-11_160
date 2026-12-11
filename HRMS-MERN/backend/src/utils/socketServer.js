import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

let io = null;

function parseCookies(cookieHeader = '') {
  const map = {};
  cookieHeader.split(';').forEach((pair) => {
    const idx = pair.indexOf('=');
    if (idx > -1) {
      const key = pair.slice(0, idx).trim();
      const val = pair.slice(idx + 1).trim();
      if (key) map[key] = decodeURIComponent(val);
    }
  });
  return map;
}

export function initSocketServer(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: env.CORS_ORIGIN.split(',').map((o) => o.trim()),
      credentials: true,
    },
  });

  io.use((socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers?.cookie || '');
      const token = cookies[env.JWT_COOKIE_NAME] || socket.handshake.auth?.token;
      if (!token) {
        return next(new Error('Unauthorized socket connection'));
      }
      const decoded = jwt.verify(token, env.JWT_SECRET);
      socket.userId = decoded.sub;
      socket.userRole = decoded.role;
      return next();
    } catch {
      return next(new Error('Invalid socket token'));
    }
  });

  io.on('connection', (socket) => {
    if (socket.userId) {
      socket.join(`user:${socket.userId}`);
    }
    if (socket.userRole) {
      socket.join(`role:${socket.userRole}`);
    }
  });

  return io;
}

export function emitUserNotification(recipientId, notification) {
  if (!io || !recipientId) return;
  io.to(`user:${recipientId.toString()}`).emit('notification:new', notification);
}


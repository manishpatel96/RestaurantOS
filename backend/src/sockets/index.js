import { Server } from 'socket.io';
import { env } from '../config/env.js';

let ioInstance = null;

export function initSockets(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: [env.frontendUrl, 'http://localhost:5173', 'http://127.0.0.1:5173'],
      credentials: true,
    },
  });

  ioInstance.on('connection', (socket) => {
    socket.on('join:branch', ({ restaurantId, branchId }) => {
      if (restaurantId && branchId) {
        socket.join(`tenant:${restaurantId}:branch:${branchId}`);
      }
    });

    socket.on('join:kds', ({ restaurantId, branchId }) => {
      if (restaurantId && branchId) {
        socket.join(`tenant:${restaurantId}:branch:${branchId}:kds`);
      }
    });

    socket.on('join:menu', ({ restaurantId }) => {
      if (restaurantId) {
        socket.join(`tenant:${restaurantId}:menu`);
      }
    });

    socket.on('join:qr_session', ({ sessionToken }) => {
      if (sessionToken) {
        socket.join(`qr_session:${sessionToken}`);
      }
    });
  });

  return ioInstance;
}

export function getIO() {
  return ioInstance;
}

export function emitBranchEvent(restaurantId, branchId, event, payload) {
  if (!ioInstance) return;
  ioInstance.to(`tenant:${restaurantId}:branch:${branchId}`).emit(event, payload);
  ioInstance.to(`tenant:${restaurantId}:branch:${branchId}:kds`).emit(event, payload);
}

export function emitMenuUpdated(restaurantId, payload = {}) {
  if (!ioInstance || !restaurantId) return;
  ioInstance.to(`tenant:${restaurantId}:menu`).emit('menu:updated', {
    restaurantId,
    timestamp: Date.now(),
    ...payload,
  });
}

export function emitQrSessionEvent(sessionToken, event, payload) {
  if (!ioInstance || !sessionToken) return;
  ioInstance.to(`qr_session:${sessionToken}`).emit(event, payload);
}

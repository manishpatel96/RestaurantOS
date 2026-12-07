import http from 'http';
import { env } from './config/env.js';
import { prisma } from './config/prisma.js';
import { createApp } from './app.js';
import { initSockets } from './sockets/index.js';

const app = createApp();
const server = http.createServer(app);
initSockets(server);

async function start() {
  try {
    await prisma.$connect();
    server.listen(env.port, () => {
      console.log(`RestaurantOS API + Socket.IO running on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
}

start();

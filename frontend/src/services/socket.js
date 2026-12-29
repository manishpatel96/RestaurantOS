import { io } from 'socket.io-client';

let socket = null;

export function getSocket() {
  if (!socket) {
    const configuredUrl = import.meta.env.VITE_SOCKET_URL;
    const socketUrl =
      configuredUrl && (import.meta.env.DEV || configuredUrl !== '/')
        ? configuredUrl
        : import.meta.env.DEV
          ? '/'
          : 'https://restaurantos-api-mije.onrender.com';
    socket = io(socketUrl, {
      withCredentials: true,
      transports: ['websocket', 'polling'],
    });
  }
  return socket;
}

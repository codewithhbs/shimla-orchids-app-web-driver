// Socket.IO while the app is in the foreground: new assignments, order status, maintenance, and
// 1.5 s location fixes for the customer's live map. In the background the location task uses REST and
// new orders arrive by push instead.
import { io } from 'socket.io-client';
import { API_URL, accessToken } from '../api/client';

let socket = null;
export function getSocket() {
  if (socket) return socket;
  const origin = API_URL.replace(/\/api\/v1$/, '');
  socket = io(origin, {
    transports: ['websocket'], // skip long-polling on mobile: faster connect, fewer requests
    auth: (cb) => cb({ token: accessToken() }), // re-read on every reconnect so refreshed tokens are used
    reconnectionDelayMax: 10000,
  });
  return socket;
}
export function closeSocket() { socket?.disconnect(); socket = null; }

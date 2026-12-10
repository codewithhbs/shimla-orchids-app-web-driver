'use client';
import { io } from 'socket.io-client';
import { API_URL, tokens } from './api';

let socket;
export const SOCKET_URL = process.env.NEXT_PUBLIC_SOCKET_URL || API_URL.replace(/\/api\/v\d+\/?$/, '');
export function getSocket() {
  const t = tokens.get()?.accessToken;
  if (!t) return null;
  if (socket && socket.auth?.token === t) return socket;
  socket?.disconnect();
  socket = io(SOCKET_URL, { auth: { token: t }, transports: ['websocket', 'polling'] });
  return socket;
}
export function closeSocket() { socket?.disconnect(); socket = null; }

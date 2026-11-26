import { io, type Socket } from 'socket.io-client';
import { SERVER_BASE_URL, YJS_WS_BASE_URL } from '../const/api_routes';
import { getAccessToken } from './jwt_manage';

const activeSockets = new Set<Socket>();
const activeYjsWebSockets = new Set<WebSocket>();

export const createSessionSocket = (sessionId: string, userId?: string): Socket => {
  const token = getAccessToken() || undefined;
  const socket = io(SERVER_BASE_URL, {
    autoConnect: false,
    reconnection: false,
    withCredentials: true,
    auth: {
      token,
      sessionId,
      userId,
    },
    query: {
      sessionId,
      ...(userId ? { userId } : {}),
    },
  });

  activeSockets.add(socket);
  socket.on('disconnect', () => {
    activeSockets.delete(socket);
  });

  return socket;
};

export const createYjsWebSocket = (sessionId: string, userId?: string): WebSocket => {
  const token = getAccessToken() || '';
  const params = new URLSearchParams();
  if (token) {
    params.set('token', token);
  }
  if (userId) {
    params.set('userId', userId);
  }
  const queryString = params.toString();
  const wsUrl = `${YJS_WS_BASE_URL}/${encodeURIComponent(sessionId)}${queryString ? `?${queryString}` : ''}`;
  const ws = new WebSocket(wsUrl);

  activeYjsWebSockets.add(ws);
  ws.addEventListener('close', () => {
    activeYjsWebSockets.delete(ws);
  });

  return ws;
};

export const closeAllActiveConnections = (): void => {
  activeSockets.forEach((socket) => {
    try {
      socket.removeAllListeners();
      socket.disconnect();
    } catch {
      // ignore disconnect errors during teardown
    }
  });
  activeSockets.clear();

  activeYjsWebSockets.forEach((ws) => {
    try {
      ws.close();
    } catch {
      // ignore websocket close errors during teardown
    }
  });
  activeYjsWebSockets.clear();
};

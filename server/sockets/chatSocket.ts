import crypto from 'node:crypto';
import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { dbStore } from '../db/store.ts';
import { bindNotificationSocket } from '../services/notificationService.ts';
import { ChatMessage } from '../types.ts';

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST'],
    },
  });

  bindNotificationSocket(io);

  io.on('connection', (socket) => {
    socket.on('therapist:subscribe', (payload: { therapistId?: string }) => {
      if (payload?.therapistId) {
        socket.join(`therapist:${payload.therapistId}`);
      }
    });

    socket.on('chat:join', (payload: { therapistId?: string; clientId?: string }) => {
      if (!payload?.therapistId || !payload?.clientId) return;
      const room = `chat:${payload.therapistId}:${payload.clientId}`;
      socket.join(room);

      const db = dbStore.getState();
      const history = db.messages.filter(
        (m) => m.therapistId === payload.therapistId && m.clientId === payload.clientId
      );
      socket.emit('chat:history', history);
    });

    socket.on(
      'chat:message',
      async (payload: {
        id?: string;
        therapistId: string;
        clientId: string;
        senderRole: 'therapist' | 'client';
        senderName: string;
        text: string;
      }) => {
        const cleanText = String(payload?.text || '').trim();
        if (!payload?.therapistId || !payload?.clientId || !cleanText) return;

        const messageId = payload.id || `msg_${crypto.randomBytes(6).toString('hex')}`;
        const room = `chat:${payload.therapistId}:${payload.clientId}`;

        const created = await dbStore.mutate((db) => {
          // Idempotency check to avoid duplicate messages on reconnect
          const existing = db.messages.find((m) => m.id === messageId);
          if (existing) return null;

          const newMsg: ChatMessage = {
            id: messageId,
            therapistId: payload.therapistId,
            clientId: payload.clientId,
            senderRole: payload.senderRole === 'therapist' ? 'therapist' : 'client',
            senderName: String(payload.senderName || 'Participant').slice(0, 80),
            text: cleanText.slice(0, 2000),
            read: false,
            createdAt: new Date().toISOString(),
          };
          db.messages.push(newMsg);
          return newMsg;
        });

        if (created) {
          io.to(room).emit('chat:message', created);
          io.to(`therapist:${payload.therapistId}`).emit('chat:thread_updated', created);
        }
      }
    );

    socket.on(
      'chat:typing',
      (payload: {
        therapistId: string;
        clientId: string;
        senderRole: 'therapist' | 'client';
        isTyping: boolean;
      }) => {
        if (!payload?.therapistId || !payload?.clientId) return;
        const room = `chat:${payload.therapistId}:${payload.clientId}`;
        socket.to(room).emit('chat:typing', {
          senderRole: payload.senderRole,
          isTyping: Boolean(payload.isTyping),
        });
      }
    );

    socket.on(
      'chat:read',
      async (payload: {
        therapistId: string;
        clientId: string;
        readerRole: 'therapist' | 'client';
      }) => {
        if (!payload?.therapistId || !payload?.clientId) return;
        const room = `chat:${payload.therapistId}:${payload.clientId}`;
        const updatedIds: string[] = [];

        await dbStore.mutate((db) => {
          db.messages.forEach((m) => {
            if (
              m.therapistId === payload.therapistId &&
              m.clientId === payload.clientId &&
              m.senderRole !== payload.readerRole &&
              !m.read
            ) {
              m.read = true;
              updatedIds.push(m.id);
            }
          });
        });

        if (updatedIds.length > 0) {
          io.to(room).emit('chat:read_ack', { updatedIds });
        }
      }
    );
  });

  return io;
}

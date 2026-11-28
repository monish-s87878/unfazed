import React, { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { CheckCheck, Send } from 'lucide-react';
import { ChatMessage } from '../../types';

interface LiveChatPanelProps {
  therapistId: string;
  clientId: string;
  senderRole: 'therapist' | 'client';
  senderName: string;
  counterpartName: string;
}

export function LiveChatPanel({
  therapistId,
  clientId,
  senderRole,
  senderName,
  counterpartName,
}: LiveChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [connected, setConnected] = useState(false);
  const [counterpartTyping, setCounterpartTyping] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('chat:join', { therapistId, clientId });
      socket.emit('chat:read', { therapistId, clientId, readerRole: senderRole });
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('chat:history', (history: ChatMessage[]) => {
      setMessages(history);
      socket.emit('chat:read', { therapistId, clientId, readerRole: senderRole });
    });

    socket.on('chat:message', (msg: ChatMessage) => {
      if (msg.therapistId !== therapistId || msg.clientId !== clientId) return;
      setMessages((prev) => {
        if (prev.some((m) => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
      if (msg.senderRole !== senderRole) {
        socket.emit('chat:read', { therapistId, clientId, readerRole: senderRole });
      }
    });

    socket.on(
      'chat:typing',
      (payload: { senderRole: 'therapist' | 'client'; isTyping: boolean }) => {
        if (payload.senderRole !== senderRole) {
          setCounterpartTyping(payload.isTyping);
        }
      }
    );

    socket.on('chat:read_ack', (payload: { updatedIds: string[] }) => {
      setMessages((prev) =>
        prev.map((m) => (payload.updatedIds.includes(m.id) ? { ...m, read: true } : m))
      );
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [therapistId, clientId, senderRole]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, counterpartTyping]);

  const handleDraftChange = (val: string) => {
    setDraft(val);
    if (!socketRef.current) return;
    socketRef.current.emit('chat:typing', {
      therapistId,
      clientId,
      senderRole,
      isTyping: val.trim().length > 0,
    });
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      socketRef.current?.emit('chat:typing', {
        therapistId,
        clientId,
        senderRole,
        isTyping: false,
      });
    }, 1500);
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || !socketRef.current) return;

    socketRef.current.emit('chat:message', {
      therapistId,
      clientId,
      senderRole,
      senderName,
      text,
    });
    socketRef.current.emit('chat:typing', {
      therapistId,
      clientId,
      senderRole,
      isTyping: false,
    });
    setDraft('');
  };

  return (
    <div className="flex h-[460px] flex-col rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{counterpartName}</h3>
          <p className="text-xs text-slate-500">
            {counterpartTyping ? `${counterpartName} is typing...` : 'Direct encrypted thread'}
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span
            className={`h-2 w-2 rounded-full ${
              connected ? 'bg-emerald-600' : 'bg-amber-500'
            }`}
          />
          <span>{connected ? 'Live Socket Connected' : 'Reconnecting'}</span>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50/70 p-4">
        {messages.length === 0 ? (
          <div className="flex h-full items-center justify-center text-center text-sm text-slate-500">
            No messages yet. Start the conversation below.
          </div>
        ) : (
          messages.map((msg) => {
            const isOwn = msg.senderRole === senderRole;
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isOwn ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[78%] rounded-lg px-3.5 py-2.5 text-sm ${
                    isOwn
                      ? 'bg-teal-700 text-white'
                      : 'border border-slate-200 bg-white text-slate-800'
                  }`}
                >
                  <p className="whitespace-pre-wrap leading-relaxed">{msg.text}</p>
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500">
                  <span className="font-mono tabular-nums">
                    {new Date(msg.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                  {isOwn && (
                    <span className="inline-flex items-center gap-0.5">
                      <CheckCheck
                        className={`h-3.5 w-3.5 ${
                          msg.read ? 'text-teal-700' : 'text-slate-400'
                        }`}
                      />
                      <span>{msg.read ? 'Read' : 'Sent'}</span>
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      <form
        onSubmit={handleSend}
        className="flex items-center gap-2 border-t border-slate-200 bg-white p-3"
      >
        <input
          type="text"
          value={draft}
          onChange={(e) => handleDraftChange(e.target.value)}
          placeholder={`Message ${counterpartName}...`}
          className="flex-1 rounded-lg border border-slate-200 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-teal-600 focus:outline-none"
        />
        <button
          type="submit"
          disabled={!draft.trim() || !connected}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-teal-800 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Send className="h-4 w-4" />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
}

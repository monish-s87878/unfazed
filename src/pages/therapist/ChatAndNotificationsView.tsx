import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { Bell, Mail, MessageSquare } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { LiveChatPanel } from '../../components/chat/LiveChatPanel';
import { useAuth } from '../../context/AuthContext';
import { NotificationEvent } from '../../types';

interface ChatThread {
  clientId: string;
  clientName: string;
  clientEmail: string;
  status: string;
  unreadCount: number;
  lastMessage: {
    text: string;
    createdAt: string;
  } | null;
}

export function ChatAndNotificationsView() {
  const { therapist } = useAuth();
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [selectedThread, setSelectedThread] = useState<ChatThread | null>(null);
  const [notifications, setNotifications] = useState<NotificationEvent[]>([]);

  const loadData = async () => {
    const [thRes, notifRes] = await Promise.all([
      apiRequest<{ threads: ChatThread[] }>('/api/chat/threads'),
      apiRequest<{ notifications: NotificationEvent[] }>('/api/chat/notifications'),
    ]);
    setThreads(thRes.threads);
    if (!selectedThread && thRes.threads.length > 0) {
      setSelectedThread(thRes.threads[0]);
    }
    setNotifications(notifRes.notifications);
  };

  useEffect(() => {
    loadData();
    if (!therapist) return;

    const socket = io({ path: '/socket.io', transports: ['websocket', 'polling'] });
    socket.on('connect', () => {
      socket.emit('therapist:subscribe', { therapistId: therapist.id });
    });
    socket.on('notification:new', (evt: NotificationEvent) => {
      setNotifications((prev) => [evt, ...prev].slice(0, 40));
    });
    socket.on('chat:thread_updated', () => {
      apiRequest<{ threads: ChatThread[] }>('/api/chat/threads')
        .then((r) => setThreads(r.threads))
        .catch(() => {});
    });

    return () => {
      socket.disconnect();
    };
  }, [therapist?.id]);

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Left Client Thread List */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-3">
        <h2 className="flex items-center gap-2 border-b border-slate-200 pb-3 text-sm font-semibold text-slate-900">
          <MessageSquare className="h-4 w-4 text-teal-700" />
          <span>Client Threads</span>
        </h2>
        <div className="mt-2 divide-y divide-slate-100">
          {threads.map((t) => {
            const active = selectedThread?.clientId === t.clientId;
            return (
              <button
                key={t.clientId}
                type="button"
                onClick={() => setSelectedThread(t)}
                className={`w-full rounded-lg px-3 py-3 text-left transition-colors ${
                  active ? 'bg-teal-50 text-teal-950' : 'hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">{t.clientName}</span>
                  {t.unreadCount > 0 && (
                    <span className="font-mono text-[11px] font-bold text-teal-700 tabular-nums">
                      {t.unreadCount} new
                    </span>
                  )}
                </div>
                <p className="mt-1 truncate text-xs text-slate-500">
                  {t.lastMessage ? t.lastMessage.text : 'No messages yet'}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Center Socket.io Live Chat */}
      <section className="lg:col-span-5">
        {therapist && selectedThread ? (
          <LiveChatPanel
            therapistId={therapist.id}
            clientId={selectedThread.clientId}
            senderRole="therapist"
            senderName={therapist.name}
            counterpartName={selectedThread.clientName}
          />
        ) : (
          <div className="flex h-[460px] items-center justify-center rounded-xl border border-slate-200 bg-white text-sm text-slate-500">
            Select a client thread to start chatting.
          </div>
        )}
      </section>

      {/* Right Automated NotificationService Queue */}
      <section className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Bell className="h-4 w-4 text-teal-700" />
            <span>NotificationService Log</span>
          </h2>
          <span className="text-[11px] text-slate-500">Event-driven</span>
        </div>
        <div className="mt-2 max-h-[400px] divide-y divide-slate-100 overflow-y-auto pr-1">
          {notifications.map((n) => (
            <div key={n.id} className="py-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{n.subject}</span>
                <span className="inline-flex items-center gap-1 font-mono text-[10px] text-teal-700 shrink-0">
                  <Mail className="h-3 w-3" />
                  <span>{n.channel === 'whatsapp' ? 'WhatsApp' : 'Email'}</span>
                </span>
              </div>
              <p className="mt-1 leading-relaxed text-slate-600">{n.message}</p>
              <p className="mt-1 font-mono text-[10px] text-slate-400 tabular-nums">
                To: {n.recipient} · {new Date(n.createdAt).toLocaleString('en-IN')}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

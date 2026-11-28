import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CalendarCheck, Check, Copy, ExternalLink, Users, Wallet } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { NotificationEvent, Session } from '../../types';

interface OverviewAnalytics {
  overview: {
    totalGrossRevenueInr: number;
    totalNetRevenueInr: number;
    activeClientsCount: number;
    totalSessionsCount: number;
    upcomingSessionsCount: number;
    noShowRatePercent: number;
  };
}

export function OverviewView() {
  const { therapist, entitlements } = useAuth();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [notifications, setNotifications] = useState<NotificationEvent[]>([]);
  const [stats, setStats] = useState<OverviewAnalytics['overview'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [sesRes, notifRes, statRes] = await Promise.all([
        apiRequest<{ sessions: Session[] }>('/api/scheduling/sessions'),
        apiRequest<{ notifications: NotificationEvent[] }>('/api/chat/notifications'),
        apiRequest<OverviewAnalytics>('/api/analytics/summary'),
      ]);
      setSessions(sesRes.sessions);
      setNotifications(notifRes.notifications.slice(0, 5));
      setStats(statRes.overview);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleStatusChange = async (sessionId: string, status: Session['status']) => {
    await apiRequest(`/api/scheduling/sessions/${sessionId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadData();
  };

  const handleCopyLink = () => {
    if (!therapist) return;
    const url = `${window.location.origin}/${therapist.slug}`;
    navigator.clipboard?.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const upcoming = sessions.filter((s) => s.status === 'confirmed').slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Branded Share Banner */}
      <section className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Welcome back, {therapist?.name}
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            {therapist?.practiceName} · {entitlements?.tier.name} · Share your branded booking link
            with clients.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleCopyLink}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-teal-700" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Copied URL' : `Copy /${therapist?.slug}`}</span>
          </button>
          <Link
            to={`/portal/${therapist?.slug}`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700 px-3.5 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-50 whitespace-nowrap"
          >
            <span>Preview Client Portal</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Net Practice Revenue</span>
            <Wallet className="h-4 w-4 text-teal-700" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {loading ? '—' : `₹${(stats?.totalNetRevenueInr || 0).toLocaleString('en-IN')}`}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Gross ₹{(stats?.totalGrossRevenueInr || 0).toLocaleString('en-IN')}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Active Clients</span>
            <Users className="h-4 w-4 text-teal-700" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {loading ? '—' : stats?.activeClientsCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Plan limit:{' '}
            {entitlements?.tier.maxActiveClients === null
              ? 'Unlimited'
              : entitlements?.tier.maxActiveClients}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Upcoming Sessions</span>
            <CalendarCheck className="h-4 w-4 text-teal-700" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {loading ? '—' : stats?.upcomingSessionsCount ?? 0}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats?.totalSessionsCount ?? 0} total sessions logged
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>No-Show Rate</span>
            <Bell className="h-4 w-4 text-teal-700" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {loading ? '—' : `${stats?.noShowRatePercent ?? 0}%`}
          </p>
          <p className="mt-1 text-xs text-slate-500">24h auto-reminders active</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Upcoming Sessions */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-semibold text-slate-900">Upcoming Confirmed Sessions</h3>
            <Link
              to="/dashboard/schedule"
              className="text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              Manage Schedule
            </Link>
          </div>

          <div className="mt-3 divide-y divide-slate-100">
            {upcoming.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                No upcoming confirmed sessions.
              </p>
            ) : (
              upcoming.map((ses) => (
                <div
                  key={ses.id}
                  className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
                >
                  <div>
                    <p className="text-sm font-medium text-slate-900">{ses.clientName}</p>
                    <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                      {new Date(ses.startIso).toLocaleString('en-IN', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}{' '}
                      · {ses.durationMinutes} min
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleStatusChange(ses.id, 'completed')}
                      className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800"
                    >
                      Mark Completed
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStatusChange(ses.id, 'no_show')}
                      className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-red-300 hover:text-red-700"
                    >
                      No-Show
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Event-Driven Notification Feed */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <h3 className="text-sm font-semibold text-slate-900">
              NotificationService Event Log
            </h3>
            <Link
              to="/dashboard/messages"
              className="text-xs font-semibold text-teal-700 hover:text-teal-800"
            >
              View All
            </Link>
          </div>
          <div className="mt-3 divide-y divide-slate-100">
            {notifications.map((n) => (
              <div key={n.id} className="py-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-800">{n.subject}</span>
                  <span className="font-mono text-[11px] text-teal-700">
                    {n.channel === 'whatsapp' ? 'WhatsApp' : 'Email'}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{n.message}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

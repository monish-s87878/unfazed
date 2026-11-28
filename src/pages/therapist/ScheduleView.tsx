import React, { useEffect, useState } from 'react';
import { CalendarOff, Clock, Plus, Save, Trash2 } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { Availability, Session, WaitlistEntry } from '../../types';

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DURATIONS = [30, 45, 60, 90];

export function ScheduleView() {
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [waitlist, setWaitlist] = useState<WaitlistEntry[]>([]);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');

  // Date override input state
  const [overrideDate, setOverrideDate] = useState('');
  const [overrideBlocked, setOverrideBlocked] = useState(true);
  const [overrideReason, setOverrideReason] = useState('');

  const loadAll = async () => {
    const [avRes, sesRes, wlRes] = await Promise.all([
      apiRequest<{ availability: Availability }>('/api/scheduling/availability'),
      apiRequest<{ sessions: Session[] }>('/api/scheduling/sessions'),
      apiRequest<{ waitlist: WaitlistEntry[] }>('/api/scheduling/waitlist'),
    ]);
    setAvailability(avRes.availability);
    setSessions(sesRes.sessions);
    setWaitlist(wlRes.waitlist);
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSaveAvailability = async () => {
    if (!availability) return;
    setSaving(true);
    setSavedMsg('');
    try {
      const res = await apiRequest<{ availability: Availability }>(
        '/api/scheduling/availability',
        {
          method: 'PUT',
          body: JSON.stringify(availability),
        }
      );
      setAvailability(res.availability);
      setSavedMsg('Weekly schedule & buffers saved.');
      window.setTimeout(() => setSavedMsg(''), 2500);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleDuration = (dur: number) => {
    if (!availability) return;
    const exists = availability.allowedDurations.includes(dur);
    const next = exists
      ? availability.allowedDurations.filter((d) => d !== dur)
      : [...availability.allowedDurations, dur].sort((a, b) => a - b);
    if (next.length === 0) return;
    setAvailability({ ...availability, allowedDurations: next });
  };

  const handleAddOverride = (e: React.FormEvent) => {
    e.preventDefault();
    if (!availability || !overrideDate) return;
    const filtered = availability.overrides.filter((o) => o.date !== overrideDate);
    setAvailability({
      ...availability,
      overrides: [
        ...filtered,
        {
          date: overrideDate,
          blocked: overrideBlocked,
          startTime: overrideBlocked ? undefined : '10:00',
          endTime: overrideBlocked ? undefined : '15:00',
          reason: overrideReason || (overrideBlocked ? 'Day blocked' : 'Custom hours'),
        },
      ],
    });
    setOverrideDate('');
    setOverrideReason('');
  };

  const handleSessionStatus = async (id: string, status: Session['status']) => {
    await apiRequest(`/api/scheduling/sessions/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadAll();
  };

  if (!availability) {
    return <div className="h-48 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Weekly Recurring Availability Editor */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Weekly Availability Template
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Timezone: {availability.timezone} · Buffers & durations apply to your public link
              </p>
            </div>
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveAvailability}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save Schedule'}</span>
            </button>
          </div>

          {savedMsg && (
            <p className="mt-3 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800">
              {savedMsg}
            </p>
          )}

          <div className="mt-4 grid gap-4 border-b border-slate-200 pb-5 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Buffer Between Sessions
              </label>
              <select
                value={availability.bufferMinutes}
                onChange={(e) =>
                  setAvailability({ ...availability, bufferMinutes: Number(e.target.value) })
                }
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              >
                {[0, 10, 15, 30].map((m) => (
                  <option key={m} value={m}>
                    {m} minutes buffer
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">
                Allowed Session Durations
              </label>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {DURATIONS.map((d) => {
                  const active = availability.allowedDurations.includes(d);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handleToggleDuration(d)}
                      className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-medium transition-colors ${
                        active
                          ? 'border-teal-700 bg-teal-700 text-white'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {d}m
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-4 divide-y divide-slate-100">
            {availability.weeklyTemplate.map((day, idx) => (
              <div
                key={day.dayOfWeek}
                className="flex flex-wrap items-center justify-between gap-3 py-2.5"
              >
                <label className="flex w-32 items-center gap-2.5 text-sm font-medium text-slate-800">
                  <input
                    type="checkbox"
                    checked={day.enabled}
                    onChange={(e) => {
                      const next = [...availability.weeklyTemplate];
                      next[idx] = { ...day, enabled: e.target.checked };
                      setAvailability({ ...availability, weeklyTemplate: next });
                    }}
                    className="h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                  />
                  <span>{DAY_NAMES[day.dayOfWeek]}</span>
                </label>

                {day.enabled ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      value={day.startTime}
                      onChange={(e) => {
                        const next = [...availability.weeklyTemplate];
                        next[idx] = { ...day, startTime: e.target.value };
                        setAvailability({ ...availability, weeklyTemplate: next });
                      }}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs"
                    />
                    <span className="text-xs text-slate-400">to</span>
                    <input
                      type="time"
                      value={day.endTime}
                      onChange={(e) => {
                        const next = [...availability.weeklyTemplate];
                        next[idx] = { ...day, endTime: e.target.value };
                        setAvailability({ ...availability, weeklyTemplate: next });
                      }}
                      className="rounded-lg border border-slate-200 px-2.5 py-1.5 font-mono text-xs"
                    />
                  </div>
                ) : (
                  <span className="text-xs text-slate-400">Unavailable</span>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* One-time Overrides & Waitlist */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <CalendarOff className="h-4 w-4 text-teal-700" />
              <span>Date Overrides & Blocked Days</span>
            </h3>
            <form onSubmit={handleAddOverride} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  required
                  value={overrideDate}
                  onChange={(e) => setOverrideDate(e.target.value)}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
                <select
                  value={overrideBlocked ? 'blocked' : 'custom'}
                  onChange={(e) => setOverrideBlocked(e.target.value === 'blocked')}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="blocked">Block Full Day</option>
                  <option value="custom">Custom Window (10–15)</option>
                </select>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="Optional note (e.g., Supervision / Leave)"
                  className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1 rounded-lg border border-teal-700 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-50"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </button>
              </div>
            </form>

            <div className="mt-4 divide-y divide-slate-100">
              {availability.overrides.map((ov) => (
                <div key={ov.date} className="flex items-center justify-between py-2 text-xs">
                  <div>
                    <span className="font-mono font-medium text-slate-800">{ov.date}</span>
                    <span className="mx-1.5 text-slate-300">·</span>
                    <span className={ov.blocked ? 'text-red-700' : 'text-teal-700'}>
                      {ov.blocked ? 'Blocked' : `${ov.startTime}–${ov.endTime}`}
                    </span>
                    {ov.reason && <span className="ml-1.5 text-slate-500">({ov.reason})</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setAvailability({
                        ...availability,
                        overrides: availability.overrides.filter((x) => x.date !== ov.date),
                      })
                    }
                    className="text-slate-400 hover:text-red-600"
                    aria-label="Remove override"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Clock className="h-4 w-4 text-teal-700" />
              <span>Priority Waitlist ({waitlist.length})</span>
            </h3>
            <div className="mt-3 divide-y divide-slate-100">
              {waitlist.length === 0 ? (
                <p className="py-4 text-xs text-slate-500">No clients on the waitlist.</p>
              ) : (
                waitlist.map((w) => (
                  <div key={w.id} className="py-2.5 text-xs">
                    <div className="flex items-center justify-between font-medium text-slate-900">
                      <span>{w.clientName}</span>
                      <span className={w.notified ? 'text-teal-700' : 'text-amber-700'}>
                        {w.notified ? 'Notified' : 'Waiting'}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-500">
                      {w.clientEmail} · {w.preferredWindow}
                    </p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>

      {/* All Sessions Ledger */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="text-base font-semibold text-slate-900">All Booked Sessions</h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="pb-2.5 font-medium">Client</th>
                <th className="pb-2.5 font-medium">Date & Time (IST)</th>
                <th className="pb-2.5 font-medium">Duration</th>
                <th className="pb-2.5 font-medium">Fee</th>
                <th className="pb-2.5 font-medium">Status</th>
                <th className="pb-2.5 text-right font-medium">Update Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sessions.map((s) => (
                <tr key={s.id} className="hover:bg-slate-50/80">
                  <td className="py-3 text-xs font-medium text-slate-900">{s.clientName}</td>
                  <td className="py-3 font-mono text-xs text-slate-600 tabular-nums">
                    {new Date(s.startIso).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </td>
                  <td className="py-3 font-mono text-xs text-slate-600 tabular-nums">
                    {s.durationMinutes} min
                  </td>
                  <td className="py-3 font-mono text-xs text-slate-900 tabular-nums">
                    ₹{s.amountInr.toLocaleString('en-IN')}
                  </td>
                  <td className="py-3 text-xs capitalize">
                    <span
                      className={`font-medium ${
                        s.status === 'completed'
                          ? 'text-emerald-700'
                          : s.status === 'no_show' || s.status === 'cancelled'
                          ? 'text-red-700'
                          : 'text-teal-800'
                      }`}
                    >
                      {s.status.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <select
                      value={s.status}
                      onChange={(e) =>
                        handleSessionStatus(s.id, e.target.value as Session['status'])
                      }
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-700"
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="completed">Completed</option>
                      <option value="no_show">No-Show</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Calendar,
  Download,
  FileText,
  Layers,
  MessageSquare,
  Shield,
  Video,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { LiveChatPanel } from '../../components/chat/LiveChatPanel';
import { Client, ClientPackage, Payment, Session, SessionNote } from '../../types';

interface PortalData {
  client: Client;
  sessions: Session[];
  payments: Payment[];
  packages: ClientPackage[];
  sharedNotes: SessionNote[];
}

export function ClientPortalPage() {
  const { slug = 'dr-sharma' } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();

  const [email, setEmail] = useState(searchParams.get('email') || 'aarav.mehta@example.in');
  const [therapistId, setTherapistId] = useState<string>('');
  const [therapistName, setTherapistName] = useState<string>('Dr. Ananya Sharma');
  const [portal, setPortal] = useState<PortalData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [activeSection, setActiveSection] = useState<'overview' | 'notes' | 'chat'>('overview');

  const loadPracticeAndPortal = async (lookupEmail: string) => {
    setLoading(true);
    setError('');
    try {
      const pub = await apiRequest<{
        therapist: { id: string; name: string };
      }>(`/api/therapists/public/${encodeURIComponent(slug)}`);
      setTherapistId(pub.therapist.id);
      setTherapistName(pub.therapist.name);

      const data = await apiRequest<PortalData>(
        `/api/clients/public/${encodeURIComponent(slug)}/portal?email=${encodeURIComponent(
          lookupEmail
        )}`
      );
      setPortal(data);
    } catch (err) {
      setPortal(null);
      setError(err instanceof Error ? err.message : 'Unable to load client portal.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (email) {
      loadPracticeAndPortal(email);
    }
  }, [slug]);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      loadPracticeAndPortal(email.trim());
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-8 px-6 py-4">
          <Link
            to={`/${slug}`}
            className="font-display text-lg font-bold tracking-tight text-teal-800 whitespace-nowrap shrink-0"
          >
            Unfazed
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <Link to={`/${slug}`} className="hover:text-teal-800 whitespace-nowrap shrink-0">
              Book Session
            </Link>
            <span className="font-semibold text-teal-800 whitespace-nowrap shrink-0">
              Client Portal
            </span>
          </nav>
          <Link
            to="/auth"
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Therapist Hub
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-6 px-6 py-10">
        {/* Client Identity Switcher / Lookup */}
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Client Portal — {therapistName}
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                Access upcoming sessions, active package credits, GST invoices, shared notes, and
                direct chat.
              </p>
            </div>
            <form onSubmit={handleLookup} className="flex items-center gap-2">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="client@example.in"
                className="w-56 rounded-lg border border-slate-200 px-3 py-2 text-xs focus:border-teal-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={loading}
                className="rounded-lg bg-teal-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
              >
                {loading ? 'Loading...' : 'Open Portal'}
              </button>
            </form>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
            <span>Client profiles:</span>
            {['aarav.mehta@example.in', 'priya.nair@example.in', 'sneha.iyer@example.in'].map(
              (demoEmail) => (
                <button
                  key={demoEmail}
                  type="button"
                  onClick={() => {
                    setEmail(demoEmail);
                    loadPracticeAndPortal(demoEmail);
                  }}
                  className={`rounded-md px-2.5 py-1 font-mono text-[11px] transition-colors ${
                    email === demoEmail
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {demoEmail}
                </button>
              )
            )}
          </div>
        </section>

        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        )}

        {portal && (
          <>
            {/* Navigation Tabs */}
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1.5">
              <button
                type="button"
                onClick={() => setActiveSection('overview')}
                className={`flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeSection === 'overview'
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Calendar className="h-3.5 w-3.5" />
                <span>Sessions & Invoices</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('notes')}
                className={`flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeSection === 'notes'
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>Shared Takeaways ({portal.sharedNotes.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSection('chat')}
                className={`flex items-center gap-2 rounded-md px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  activeSection === 'chat'
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <MessageSquare className="h-3.5 w-3.5" />
                <span>Live Chat with {therapistName}</span>
              </button>
            </div>

            {activeSection === 'overview' && (
              <div className="space-y-6">
                {/* Active Packages */}
                {portal.packages.length > 0 && (
                  <section className="rounded-xl border border-slate-200 bg-white p-6">
                    <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <Layers className="h-4 w-4 text-teal-700" />
                      <span>Active Session Packages</span>
                    </h2>
                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      {portal.packages.map((cp) => (
                        <div
                          key={cp.id}
                          className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-4"
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{cp.packageName}</p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              Expires {new Date(cp.expiresAt).toLocaleDateString('en-IN')}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-mono text-lg font-bold text-teal-800 tabular-nums">
                              {cp.remainingSessions} / {cp.totalSessions}
                            </p>
                            <p className="text-[11px] text-slate-500">credits left</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* Sessions */}
                <section className="rounded-xl border border-slate-200 bg-white p-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-slate-900">Your Sessions</h2>
                    <Link
                      to={`/${slug}`}
                      className="text-xs font-semibold text-teal-700 hover:text-teal-800"
                    >
                      + Book Another Session
                    </Link>
                  </div>
                  <div className="mt-4 divide-y divide-slate-200">
                    {portal.sessions.length === 0 ? (
                      <p className="py-4 text-sm text-slate-500">No sessions scheduled yet.</p>
                    ) : (
                      portal.sessions.map((ses) => (
                        <div
                          key={ses.id}
                          className="flex flex-col justify-between gap-3 py-3.5 sm:flex-row sm:items-center"
                        >
                          <div>
                            <p className="text-sm font-medium text-slate-900">
                              {new Date(ses.startIso).toLocaleString('en-IN', {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })}
                            </p>
                            <p className="mt-0.5 text-xs text-slate-500">
                              {ses.durationMinutes} min · {ses.mode === 'video' ? 'Video Call' : 'In Person'} ·{' '}
                              <span className="capitalize font-medium text-slate-700">
                                {ses.status.replace('_', ' ')}
                              </span>
                            </p>
                          </div>
                          {ses.status === 'confirmed' && (
                            <span className="inline-flex items-center gap-1.5 font-mono text-xs text-teal-700">
                              <Video className="h-3.5 w-3.5" />
                              <span>{ses.meetingLink}</span>
                            </span>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* Payments & Invoices */}
                <section className="rounded-xl border border-slate-200 bg-white p-6">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Payment History & GST Invoices
                  </h2>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs text-slate-500">
                          <th className="pb-2.5 font-medium">Invoice</th>
                          <th className="pb-2.5 font-medium">Description</th>
                          <th className="pb-2.5 font-medium">Method</th>
                          <th className="pb-2.5 text-right font-medium">Amount</th>
                          <th className="pb-2.5 text-right font-medium">PDF</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {portal.payments.map((p) => (
                          <tr key={p.id}>
                            <td className="py-3 font-mono text-xs font-medium text-slate-800">
                              {p.invoiceNumber}
                            </td>
                            <td className="py-3 text-xs text-slate-700">{p.description}</td>
                            <td className="py-3 text-xs text-slate-500">{p.method}</td>
                            <td className="py-3 text-right font-mono text-xs font-semibold text-slate-900 tabular-nums">
                              ₹{p.grossAmountInr.toLocaleString('en-IN')}
                            </td>
                            <td className="py-3 text-right">
                              <a
                                href={`/api/payments/invoice/${p.id}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span>Download</span>
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              </div>
            )}

            {activeSection === 'notes' && (
              <section className="rounded-xl border border-slate-200 bg-white p-6">
                <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
                  <div>
                    <h2 className="text-base font-semibold text-slate-900">
                      Shared Session Takeaways
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Only reflections explicitly marked as Shared by {therapistName} are accessible
                      here. Private therapist clinical notes never leave the therapist workspace.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 whitespace-nowrap">
                    <Shield className="h-3.5 w-3.5" />
                    <span>API Role-Filtered</span>
                  </span>
                </div>

                <div className="mt-5 space-y-4">
                  {portal.sharedNotes.length === 0 ? (
                    <p className="py-6 text-center text-sm text-slate-500">
                      No shared notes published for your sessions yet.
                    </p>
                  ) : (
                    portal.sharedNotes.map((note) => (
                      <article
                        key={note.id}
                        className="rounded-lg border border-slate-200 bg-slate-50/70 p-5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-slate-900">{note.title}</h3>
                          <span className="font-mono text-xs text-slate-500 tabular-nums">
                            {new Date(note.updatedAt).toLocaleDateString('en-IN')}
                          </span>
                        </div>
                        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-slate-700">
                          {note.body}
                        </p>
                      </article>
                    ))
                  )}
                </div>
              </section>
            )}

            {activeSection === 'chat' && therapistId && (
              <LiveChatPanel
                therapistId={therapistId}
                clientId={portal.client.id}
                senderRole="client"
                senderName={portal.client.name}
                counterpartName={therapistName}
              />
            )}
          </>
        )}
      </main>
    </div>
  );
}

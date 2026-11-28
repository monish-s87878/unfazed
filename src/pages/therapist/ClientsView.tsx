import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Plus, Search, ShieldCheck, X } from 'lucide-react';
import { ApiError, apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useEntitlement } from '../../hooks/useEntitlement';
import { Client, ClientPackage, Payment, Session, SessionNote } from '../../types';

interface ClientDetailPayload {
  client: Client;
  sessions: Session[];
  payments: Payment[];
  notes: SessionNote[];
  packages: ClientPackage[];
}

export function ClientsView() {
  const { openUpgradePrompt, refreshMe } = useAuth();
  const { requireOrPrompt } = useEntitlement();

  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | Client['status']>('all');
  const [sortBy, setSortBy] = useState<'name' | 'recent'>('recent');

  const [selectedDetail, setSelectedDetail] = useState<ClientDetailPayload | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);

  // Add client form
  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newTags, setNewTags] = useState('');
  const [formError, setFormError] = useState('');

  const loadClients = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ clients: Client[] }>('/api/clients');
      setClients(res.clients);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClients();
  }, []);

  const filteredClients = useMemo(() => {
    const q = search.trim().toLowerCase();
    return clients
      .filter((c) => {
        if (statusFilter !== 'all' && c.status !== statusFilter) return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.tags.some((t) => t.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
  }, [clients, search, statusFilter, sortBy]);

  const handleOpenAddModal = () => {
    // Verify active client cap entitlement before opening client creation form
    if (!requireOrPrompt('active_client_cap')) {
      return;
    }
    setFormError('');
    setShowAddModal(true);
  };

  const handleAddClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    try {
      await apiRequest('/api/clients', {
        method: 'POST',
        body: JSON.stringify({
          name: newName,
          email: newEmail,
          phone: newPhone,
          tags: newTags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
        }),
      });
      setShowAddModal(false);
      setNewName('');
      setNewEmail('');
      setNewPhone('');
      setNewTags('');
      await Promise.all([loadClients(), refreshMe()]);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ENTITLEMENT_REQUIRED' && err.entitlement) {
        setShowAddModal(false);
        openUpgradePrompt(err.entitlement);
        return;
      }
      setFormError(err instanceof Error ? err.message : 'Unable to create client.');
    }
  };

  const handleSelectClient = async (clientId: string) => {
    const detail = await apiRequest<ClientDetailPayload>(`/api/clients/${clientId}`);
    setSelectedDetail(detail);
  };

  const handleUpdateClientStatus = async (
    clientId: string,
    status: Client['status']
  ) => {
    await apiRequest(`/api/clients/${clientId}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    await loadClients();
    if (selectedDetail?.client.id === clientId) {
      await handleSelectClient(clientId);
    }
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <section className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search client or tag..."
              className="w-60 rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-xs focus:border-teal-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['all', 'active', 'onboarding', 'completed'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                  statusFilter === st
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'name' | 'recent')}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700"
          >
            <option value="recent">Sort: Most Recent</option>
            <option value="name">Sort: Name A–Z</option>
          </select>
        </div>

        <button
          type="button"
          onClick={handleOpenAddModal}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add Client</span>
        </button>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Client Table */}
        <section
          className={`rounded-xl border border-slate-200 bg-white p-5 ${
            selectedDetail ? 'lg:col-span-7' : 'lg:col-span-12'
          }`}
        >
          {loading ? (
            <div className="h-44 animate-pulse rounded-lg bg-slate-100" />
          ) : filteredClients.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No clients match your filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="pb-2.5 font-medium">Client</th>
                    <th className="pb-2.5 font-medium">Tags</th>
                    <th className="pb-2.5 font-medium">Consent</th>
                    <th className="pb-2.5 text-right font-medium">Sessions</th>
                    <th className="pb-2.5 text-right font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredClients.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => handleSelectClient(c.id)}
                      className={`cursor-pointer transition-colors hover:bg-teal-50/40 ${
                        selectedDetail?.client.id === c.id ? 'bg-teal-50/60' : ''
                      }`}
                    >
                      <td className="py-3">
                        <p className="text-xs font-semibold text-slate-900">{c.name}</p>
                        <p className="text-[11px] text-slate-500">{c.email}</p>
                      </td>
                      <td className="py-3 text-xs text-slate-600">
                        {c.tags.length > 0 ? c.tags.join(' · ') : '—'}
                      </td>
                      <td className="py-3 text-xs">
                        {c.intake?.consentAccepted ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Signed</span>
                          </span>
                        ) : (
                          <span className="text-amber-700">Pending</span>
                        )}
                      </td>
                      <td className="py-3 text-right font-mono text-xs text-slate-800 tabular-nums">
                        {c.sessionCount ?? 0}
                      </td>
                      <td className="py-3 text-right text-xs font-medium capitalize text-slate-700">
                        {c.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Aggregated Individual Client Profile */}
        {selectedDetail && (
          <section className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-5">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {selectedDetail.client.name}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selectedDetail.client.email} · {selectedDetail.client.timezone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex items-center justify-between text-xs">
              <span className="text-slate-600">Caseload Status</span>
              <select
                value={selectedDetail.client.status}
                onChange={(e) =>
                  handleUpdateClientStatus(
                    selectedDetail.client.id,
                    e.target.value as Client['status']
                  )
                }
                className="rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium"
              >
                <option value="active">Active</option>
                <option value="onboarding">Onboarding</option>
                <option value="paused">Paused</option>
                <option value="completed">Completed</option>
              </select>
            </div>

            {/* Intake & Digital Consent Record */}
            <div className="mt-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-center justify-between">
                <h3 className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-700" />
                  <span>Intake & Consent Audit</span>
                </h3>
                {selectedDetail.client.intake?.consentTimestamp && (
                  <span className="font-mono text-[10px] text-emerald-700 tabular-nums">
                    {new Date(selectedDetail.client.intake.consentTimestamp).toLocaleDateString(
                      'en-IN'
                    )}
                  </span>
                )}
              </div>
              {selectedDetail.client.intake ? (
                <div className="mt-2.5 space-y-1.5 text-xs text-slate-700">
                  <p>
                    <strong className="text-slate-900">Concern:</strong>{' '}
                    {selectedDetail.client.intake.presentingConcern}
                  </p>
                  {selectedDetail.client.intake.goals && (
                    <p>
                      <strong className="text-slate-900">Goals:</strong>{' '}
                      {selectedDetail.client.intake.goals}
                    </p>
                  )}
                  {selectedDetail.client.intake.emergencyContact && (
                    <p>
                      <strong className="text-slate-900">Emergency:</strong>{' '}
                      {selectedDetail.client.intake.emergencyContact}
                    </p>
                  )}
                </div>
              ) : (
                <p className="mt-2 text-xs text-slate-500">
                  Client has not submitted their digital intake form yet.
                </p>
              )}
            </div>

            {/* Aggregated Counts */}
            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-200 pt-4 text-center">
              <div>
                <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  {selectedDetail.sessions.length}
                </p>
                <p className="text-[11px] text-slate-500">Sessions</p>
              </div>
              <div>
                <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  ₹
                  {selectedDetail.payments
                    .reduce((s, p) => s + p.grossAmountInr, 0)
                    .toLocaleString('en-IN')}
                </p>
                <p className="text-[11px] text-slate-500">Paid</p>
              </div>
              <div>
                <p className="font-mono text-base font-bold text-slate-900 tabular-nums">
                  {selectedDetail.notes.length}
                </p>
                <p className="text-[11px] text-slate-500">Notes</p>
              </div>
            </div>
          </section>
        )}
      </div>

      {/* Add Client Modal */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-semibold text-slate-900">Add New Client</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleAddClient} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700">Full Name *</label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Email *</label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">Phone</label>
                <input
                  type="tel"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={newTags}
                  onChange={(e) => setNewTags(e.target.value)}
                  placeholder="Anxiety, Weekly"
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              {formError && <p className="text-xs text-red-600">{formError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                >
                  Create Client
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

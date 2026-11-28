import React, { useEffect, useState } from 'react';
import { Eye, Lock, Plus, Share2 } from 'lucide-react';
import { ApiError, apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useEntitlement } from '../../hooks/useEntitlement';
import { Client, DapContent, SessionNote, SoapContent } from '../../types';

export function NotesView() {
  const { openUpgradePrompt } = useAuth();
  const { canAccess, requireOrPrompt } = useEntitlement();

  const [clients, setClients] = useState<Client[]>([]);
  const [notes, setNotes] = useState<SessionNote[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<string>('all');

  // Composer state
  const [clientId, setClientId] = useState('');
  const [title, setTitle] = useState('');
  const [visibility, setVisibility] = useState<'private' | 'shared'>('private');
  const [format, setFormat] = useState<'freeform' | 'soap' | 'dap'>('freeform');
  const [body, setBody] = useState('');
  const [soap, setSoap] = useState<SoapContent>({
    subjective: '',
    objective: '',
    assessment: '',
    plan: '',
  });
  const [dap, setDap] = useState<DapContent>({
    data: '',
    assessment: '',
    plan: '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadAll = async () => {
    const [clRes, noteRes] = await Promise.all([
      apiRequest<{ clients: Client[] }>('/api/clients'),
      apiRequest<{ notes: SessionNote[] }>(
        selectedClientId === 'all'
          ? '/api/notes'
          : `/api/notes?clientId=${encodeURIComponent(selectedClientId)}`
      ),
    ]);
    setClients(clRes.clients);
    if (!clientId && clRes.clients.length > 0) {
      setClientId(clRes.clients[0].id);
    }
    setNotes(noteRes.notes);
  };

  useEffect(() => {
    loadAll();
  }, [selectedClientId]);

  const handleSelectFormat = (nextFormat: 'freeform' | 'soap' | 'dap') => {
    if (nextFormat !== 'freeform' && !requireOrPrompt('structured_notes')) {
      return;
    }
    setFormat(nextFormat);
  };

  const applySnippet = (prefix: string) => {
    setBody((prev) => (prev ? `${prev}\n${prefix}` : prefix));
  };

  const handleSaveNote = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await apiRequest('/api/notes', {
        method: 'POST',
        body: JSON.stringify({
          clientId,
          title,
          type: visibility,
          format,
          body,
          structuredData: format === 'soap' ? soap : format === 'dap' ? dap : undefined,
        }),
      });
      setTitle('');
      setBody('');
      setSoap({ subjective: '', objective: '', assessment: '', plan: '' });
      setDap({ data: '', assessment: '', plan: '' });
      await loadAll();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'ENTITLEMENT_REQUIRED' && err.entitlement) {
        openUpgradePrompt(err.entitlement);
        return;
      }
      setError(err instanceof Error ? err.message : 'Unable to save note.');
    } finally {
      setSaving(false);
    }
  };

  const structuredAllowed = canAccess('structured_notes');

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      {/* Note Composer */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
        <div className="border-b border-slate-200 pb-4">
          <h2 className="text-base font-semibold text-slate-900">Write Clinical Note</h2>
          <p className="mt-1 text-xs text-slate-500">
            Private notes stay strictly inside your therapist API. Shared notes appear in the
            client’s portal.
          </p>
        </div>

        <form onSubmit={handleSaveNote} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Client</label>
              <select
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Visibility Boundary</label>
              <div className="mt-1 flex rounded-lg bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => setVisibility('private')}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors ${
                    visibility === 'private'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  <Lock className="h-3.5 w-3.5 text-slate-700" />
                  <span>Private</span>
                </button>
                <button
                  type="button"
                  onClick={() => setVisibility('shared')}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-md py-1.5 text-xs font-medium transition-colors ${
                    visibility === 'shared'
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  <Share2 className="h-3.5 w-3.5" />
                  <span>Shared</span>
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Template Format</label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {(['freeform', 'soap', 'dap'] as const).map((fmt) => {
                const locked = fmt !== 'freeform' && !structuredAllowed;
                return (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => handleSelectFormat(fmt)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium uppercase transition-colors ${
                      format === fmt
                        ? 'border-teal-700 bg-teal-700 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {locked && <Lock className="h-3 w-3 text-amber-600" />}
                    <span>{fmt === 'freeform' ? 'Freeform' : fmt}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Note Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Session 4 — Cognitive Reframing Progress"
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
            />
          </div>

          {format === 'freeform' && (
            <div>
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700">Session Notes</label>
                <div className="flex items-center gap-1 text-xs">
                  <button
                    type="button"
                    onClick={() => applySnippet('• ')}
                    className="rounded border border-slate-200 px-2 py-0.5 text-slate-600 hover:bg-slate-50"
                  >
                    + Bullet
                  </button>
                  <button
                    type="button"
                    onClick={() => applySnippet('Action Item: ')}
                    className="rounded border border-slate-200 px-2 py-0.5 text-slate-600 hover:bg-slate-50"
                  >
                    + Action
                  </button>
                </div>
              </div>
              <textarea
                rows={6}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Document observations, homework, or client takeaways..."
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>
          )}

          {format === 'soap' && (
            <div className="space-y-3">
              {(['subjective', 'objective', 'assessment', 'plan'] as const).map((key) => (
                <div key={key}>
                  <label className="block text-xs font-semibold capitalize text-slate-700">
                    {key}
                  </label>
                  <textarea
                    rows={2}
                    value={soap[key]}
                    onChange={(e) => setSoap({ ...soap, [key]: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}

          {format === 'dap' && (
            <div className="space-y-3">
              {(['data', 'assessment', 'plan'] as const).map((key) => (
                <div key={key}>
                  <label className="block text-xs font-semibold capitalize text-slate-700">
                    {key}
                  </label>
                  <textarea
                    rows={2}
                    value={dap[key]}
                    onChange={(e) => setDap({ ...dap, [key]: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-1.5 text-xs focus:border-teal-600 focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}

          {error && <p className="text-xs text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            <span>
              {saving
                ? 'Saving...'
                : visibility === 'private'
                ? 'Save Private Clinical Note'
                : 'Publish Shared Note to Client Portal'}
            </span>
          </button>
        </form>
      </section>

      {/* Notes Timeline */}
      <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <h2 className="text-base font-semibold text-slate-900">Clinical Notes History</h2>
          <select
            value={selectedClientId}
            onChange={(e) => setSelectedClientId(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs text-slate-700"
          >
            <option value="all">All Clients</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 space-y-4">
          {notes.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No clinical notes yet.</p>
          ) : (
            notes.map((n) => (
              <article
                key={n.id}
                className="rounded-lg border border-slate-200 bg-slate-50/60 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-900">{n.clientName}</span>
                  <div className="flex items-center gap-2 text-slate-500">
                    <span className="uppercase">{n.format}</span>
                    <span>·</span>
                    <span
                      className={`inline-flex items-center gap-1 font-medium ${
                        n.type === 'private' ? 'text-slate-700' : 'text-teal-700'
                      }`}
                    >
                      {n.type === 'private' ? (
                        <Lock className="h-3 w-3" />
                      ) : (
                        <Eye className="h-3 w-3" />
                      )}
                      <span>{n.type === 'private' ? 'Private' : 'Shared'}</span>
                    </span>
                    <span>·</span>
                    <span className="font-mono tabular-nums">
                      {new Date(n.updatedAt).toLocaleDateString('en-IN')}
                    </span>
                  </div>
                </div>
                <h3 className="mt-2 text-sm font-semibold text-slate-900">{n.title}</h3>
                {n.body && (
                  <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                    {n.body}
                  </p>
                )}
                {n.structuredData && (
                  <div className="mt-2 space-y-1 border-t border-slate-200 pt-2 text-xs text-slate-700">
                    {Object.entries(n.structuredData).map(([k, v]) => (
                      <p key={k}>
                        <strong className="capitalize text-slate-900">{k}:</strong> {v}
                      </p>
                    ))}
                  </div>
                )}
              </article>
            ))
          )}
        </div>
      </section>
    </div>
  );
}

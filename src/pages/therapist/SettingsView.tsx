import React, { useEffect, useState } from 'react';
import { Check, Plus, Save, Trash2 } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { IntakeFieldConfig, SubscriptionTierId } from '../../types';

export function SettingsView() {
  const { therapist, entitlements, tiers, refreshMe, switchTier } = useAuth();

  const [name, setName] = useState(therapist?.name || '');
  const [credentials, setCredentials] = useState(therapist?.credentials || '');
  const [practiceName, setPracticeName] = useState(therapist?.practiceName || '');
  const [slug, setSlug] = useState(therapist?.slug || '');
  const [city, setCity] = useState(therapist?.city || '');
  const [bio, setBio] = useState(therapist?.bio || '');
  const [gstin, setGstin] = useState(therapist?.gstin || '');
  const [rate, setRate] = useState(String(therapist?.baseSessionRateInr || 1800));
  const [specializations, setSpecializations] = useState(
    (therapist?.specializations || []).join(', ')
  );
  const [languages, setLanguages] = useState((therapist?.languages || []).join(', '));
  const [customFields, setCustomFields] = useState<IntakeFieldConfig[]>(
    therapist?.customIntakeFields || []
  );

  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<'text' | 'textarea' | 'select'>('text');
  const [slugStatus, setSlugStatus] = useState<'idle' | 'available' | 'taken'>('idle');
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!slug.trim() || !therapist) return;
    const timer = window.setTimeout(async () => {
      try {
        const res = await apiRequest<{ available: boolean }>(
          `/api/therapists/check-slug/${encodeURIComponent(slug)}?excludeId=${therapist.id}`
        );
        setSlugStatus(res.available ? 'available' : 'taken');
      } catch {
        setSlugStatus('idle');
      }
    }, 250);
    return () => window.clearTimeout(timer);
  }, [slug, therapist?.id]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSavedNotice('');
    try {
      await apiRequest('/api/therapists/profile', {
        method: 'PUT',
        body: JSON.stringify({
          name,
          credentials,
          practiceName,
          slug,
          city,
          bio,
          gstin,
          baseSessionRateInr: Number(rate),
          specializations: specializations
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          languages: languages
            .split(',')
            .map((l) => l.trim())
            .filter(Boolean),
          customIntakeFields: customFields,
        }),
      });
      await refreshMe();
      setSavedNotice('Profile, branded slug, and custom intake fields saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddIntakeField = () => {
    if (!newFieldLabel.trim()) return;
    setCustomFields((prev) => [
      ...prev,
      {
        id: `field_${Date.now()}`,
        label: newFieldLabel.trim(),
        type: newFieldType,
        required: false,
        options: newFieldType === 'select' ? ['Low', 'Moderate', 'High'] : undefined,
      },
    ]);
    setNewFieldLabel('');
  };

  const handleTierSwitch = async (tierId: SubscriptionTierId) => {
    await switchTier(tierId);
  };

  return (
    <div className="space-y-6">
      {/* Subscription Tiers & Centralized Entitlements Matrix */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="border-b border-slate-200 pb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Subscription Tiers & Entitlement Service
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Switch tiers below to test centralized feature gating across Clients, Structured SOAP/DAP
            Notes, Waitlist Auto-Notify, and Advanced Analytics.
          </p>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {tiers.map((tier) => {
            const isActive = entitlements?.tier.id === tier.id;
            return (
              <div
                key={tier.id}
                className={`flex flex-col justify-between rounded-lg border p-4 ${
                  isActive ? 'border-teal-700 bg-teal-50/40' : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">{tier.name}</h3>
                    {isActive && (
                      <span className="text-xs font-semibold text-teal-800">Active Plan</span>
                    )}
                  </div>
                  <p className="mt-2 font-mono text-xl font-bold text-slate-900 tabular-nums">
                    {tier.monthlyPriceInr === 0
                      ? '₹0'
                      : `₹${tier.monthlyPriceInr.toLocaleString('en-IN')}`}
                    <span className="font-sans text-xs font-normal text-slate-500"> / mo</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{tier.tagline}</p>

                  <ul className="mt-4 space-y-1.5 border-t border-slate-200 pt-3">
                    {tier.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2 text-xs text-slate-700">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={isActive}
                  onClick={() => handleTierSwitch(tier.id)}
                  className={`mt-5 w-full rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                    isActive
                      ? 'border border-slate-200 bg-slate-100 text-slate-500'
                      : 'bg-teal-700 text-white hover:bg-teal-800'
                  }`}
                >
                  {isActive ? 'Current Tier' : `Activate ${tier.name}`}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Profile, Branded Link & Custom Intake Builder */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-xl border border-slate-200 bg-white p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Practice Profile, Branded Slug & Intake Builder
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Changes reflect immediately on your public link and GST tax invoices.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </div>

        {savedNotice && (
          <p className="rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800">
            {savedNotice}
          </p>
        )}
        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">Therapist Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Credentials</label>
            <input
              type="text"
              value={credentials}
              onChange={(e) => setCredentials(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Practice Name</label>
            <input
              type="text"
              value={practiceName}
              onChange={(e) => setPracticeName(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">Branded Slug</label>
            <div className="mt-1 flex items-center rounded-lg border border-slate-200">
              <span className="border-r border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-500">
                unfazed.in/
              </span>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="w-full px-3 py-2 font-mono text-sm focus:outline-none"
              />
            </div>
            {slugStatus !== 'idle' && (
              <p
                className={`mt-1 text-xs ${
                  slugStatus === 'available' ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {slugStatus === 'available' ? 'Slug available' : 'Slug already in use'}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Base 60-Min Rate (INR)
            </label>
            <input
              type="number"
              min={100}
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">GSTIN (Optional)</label>
            <input
              type="text"
              value={gstin}
              onChange={(e) => setGstin(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Specializations (comma-separated)
            </label>
            <input
              type="text"
              value={specializations}
              onChange={(e) => setSpecializations(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Languages (comma-separated)
            </label>
            <input
              type="text"
              value={languages}
              onChange={(e) => setLanguages(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">Public Bio</label>
          <textarea
            rows={3}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
          />
        </div>

        {/* Dynamic Custom Intake Form Builder */}
        <div className="border-t border-slate-200 pt-5">
          <h3 className="text-sm font-semibold text-slate-900">
            Custom Client Intake Form Questions (JSON Schema)
          </h3>
          <div className="mt-3 space-y-2">
            {customFields.map((field) => (
              <div
                key={field.id}
                className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs"
              >
                <div>
                  <span className="font-medium text-slate-900">{field.label}</span>
                  <span className="ml-2 font-mono text-[11px] uppercase text-slate-500">
                    ({field.type})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setCustomFields((prev) => prev.filter((f) => f.id !== field.id))
                  }
                  className="text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <input
              type="text"
              value={newFieldLabel}
              onChange={(e) => setNewFieldLabel(e.target.value)}
              placeholder="Add custom intake question..."
              className="flex-1 rounded-lg border border-slate-200 px-3 py-2 text-xs"
            />
            <select
              value={newFieldType}
              onChange={(e) =>
                setNewFieldType(e.target.value as 'text' | 'textarea' | 'select')
              }
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
            >
              <option value="text">Short Text</option>
              <option value="textarea">Long Answer</option>
              <option value="select">Dropdown</option>
            </select>
            <button
              type="button"
              onClick={handleAddIntakeField}
              className="inline-flex items-center gap-1 rounded-lg border border-teal-700 px-3 py-2 text-xs font-semibold text-teal-800 hover:bg-teal-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Question</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

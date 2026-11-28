import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Lock, Sparkles, UserCheck } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

export function AuthPage() {
  const { therapist, login, register, demoLogin, loading } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('dr.sharma@unfazed.in');
  const [password, setPassword] = useState('Unfazed@2026');
  const [name, setName] = useState('');
  const [practiceName, setPracticeName] = useState('');
  const [slug, setSlug] = useState('');
  const [city, setCity] = useState('Bengaluru, India');
  const [slugAvailable, setSlugAvailable] = useState<boolean | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (therapist) {
      navigate('/dashboard', { replace: true });
    }
  }, [therapist, navigate]);

  useEffect(() => {
    if (mode !== 'register' || !slug.trim()) {
      setSlugAvailable(null);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const res = await apiRequest<{ slug: string; available: boolean }>(
          `/api/therapists/check-slug/${encodeURIComponent(slug)}`
        );
        setSlugAvailable(res.available);
      } catch {
        setSlugAvailable(null);
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [slug, mode]);

  const handleNameChange = (val: string) => {
    setName(val);
    if (!slug || slug === name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')) {
      const next = val.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      setSlug(next);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      if (mode === 'login') {
        await login(email, password);
      } else {
        await register({ name, email, password, practiceName, slug, city });
      }
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    }
  };

  const handleDemo = async () => {
    setError('');
    try {
      await demoLogin();
      navigate('/dashboard');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to start demo session.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-6 py-4">
          <Link
            to="/dr-sharma"
            className="font-display text-xl font-bold tracking-tight text-teal-800 whitespace-nowrap shrink-0"
          >
            Unfazed
          </Link>
          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <Link to="/dr-sharma" className="hover:text-teal-800 whitespace-nowrap shrink-0">
              Branded Link (/dr-sharma)
            </Link>
            <Link to="/portal/dr-sharma" className="hover:text-teal-800 whitespace-nowrap shrink-0">
              Client Portal
            </Link>
          </nav>
          <Link
            to="/dr-sharma"
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            View Public Page
          </Link>
        </div>
      </header>

      <main className="mx-auto grid max-w-5xl gap-10 px-6 py-12 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-6">
          <p className="text-xs font-semibold tracking-wide text-teal-700">
            PRACTICE MANAGEMENT FOR THERAPISTS IN INDIA
          </p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Run your entire private practice from one branded link.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Client acquisition, timezone-converted scheduling, compliance intake & digital consent,
            test-mode Razorpay payments with GST invoices, role-isolated clinical notes, real-time
            Socket.io chat, and tier-gated analytics.
          </p>

          <div className="mt-8 space-y-4 border-t border-slate-200 pt-6">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Built for Private Practice Workflows
                </h2>
                <p className="text-sm text-slate-600">
                  Manage your weekly availability, session packages, GST billing, and clinical
                  documentation from one workspace—or register your own branded link.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Lock className="mt-0.5 h-5 w-5 shrink-0 text-teal-700" />
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Private vs. Shared Note Boundaries
                </h2>
                <p className="text-sm text-slate-600">
                  Client portal routes strictly filter out private clinical notes at the API layer
                  before any response is returned.
                </p>
              </div>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap gap-3">
            <button
              type="button"
              disabled={loading}
              onClick={handleDemo}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <UserCheck className="h-4 w-4" />
              <span>Continue as Dr. Ananya Sharma</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <Link
              to="/dr-sharma"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <span>Open Client Booking (/dr-sharma)</span>
            </Link>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-6">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Therapist Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => handleNameChange(e.target.value)}
                    placeholder="e.g., Dr. Meera Kapoor"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">Practice Name</label>
                    <input
                      type="text"
                      value={practiceName}
                      onChange={(e) => setPracticeName(e.target.value)}
                      placeholder="e.g., Stillwater Counseling"
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">City</label>
                    <input
                      type="text"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="Mumbai, India"
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Branded Link Slug
                  </label>
                  <div className="mt-1 flex items-center rounded-lg border border-slate-200 focus-within:border-teal-600">
                    <span className="border-r border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-500">
                      unfazed.in/
                    </span>
                    <input
                      type="text"
                      required
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                      placeholder="dr-meera"
                      className="w-full px-3 py-2 font-mono text-sm focus:outline-none"
                    />
                  </div>
                  {slugAvailable !== null && (
                    <p
                      className={`mt-1 text-xs ${
                        slugAvailable ? 'text-emerald-700' : 'text-red-600'
                      }`}
                    >
                      {slugAvailable
                        ? `/${slug} is available`
                        : `/${slug} is already taken`}
                    </p>
                  )}
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-slate-700">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@practice.in"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                className="mt-1 w-full rounded-lg border border-slate-200 px-3.5 py-2 text-sm focus:border-teal-600 focus:outline-none"
              />
            </div>

            {error && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {loading
                  ? 'Signing in...'
                  : mode === 'login'
                  ? 'Sign In to Dashboard'
                  : 'Create Branded Practice'}
              </span>
            </button>
          </form>

          {mode === 'login' && (
            <div className="mt-4 border-t border-slate-200 pt-4 text-xs text-slate-500">
              Demo credentials pre-filled: <span className="font-mono">dr.sharma@unfazed.in</span> /{' '}
              <span className="font-mono">Unfazed@2026</span>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

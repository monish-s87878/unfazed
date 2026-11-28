import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Lock } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { EntitlementDecision } from '../../types';

interface AnalyticsPayload {
  entitlement: EntitlementDecision;
  overview: {
    totalGrossRevenueInr: number;
    totalNetRevenueInr: number;
    totalPlatformFeeInr: number;
    activeClientsCount: number;
    totalSessionsCount: number;
    upcomingSessionsCount: number;
    noShowRatePercent: number;
  };
  revenueTrend: { month: string; grossInr: number; netInr: number; sessions: number }[] | null;
  sessionBreakdown: { status: string; count: number }[] | null;
  packageUtilization: { packageName: string; used: number; remaining: number }[] | null;
}

export function AnalyticsView() {
  const { openUpgradePrompt, therapist } = useAuth();
  const [data, setData] = useState<AnalyticsPayload | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    apiRequest<AnalyticsPayload>('/api/analytics/summary')
      .then(setData)
      .finally(() => setLoading(false));
  }, [therapist?.subscriptionTierId]);

  if (loading || !data) {
    return <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />;
  }

  return (
    <div className="space-y-6">
      {/* Basic Metrics Row (Always available) */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Gross Revenue</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            ₹{data.overview.totalGrossRevenueInr.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Net Practice Payout</p>
          <p className="mt-2 font-mono text-2xl font-bold text-teal-800 tabular-nums">
            ₹{data.overview.totalNetRevenueInr.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">Active Caseload</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {data.overview.activeClientsCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <p className="text-xs text-slate-500">No-Show Rate</p>
          <p className="mt-2 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {data.overview.noShowRatePercent}%
          </p>
        </div>
      </section>

      {/* Gated Deep Analytics Pipelines */}
      {!data.entitlement.allowed ? (
        <section className="rounded-xl border border-slate-200 bg-white p-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
            <Lock className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-semibold text-slate-900">
            Advanced Analytics Pipeline Gated
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
            {data.entitlement.reason}
          </p>
          <button
            type="button"
            onClick={() => openUpgradePrompt(data.entitlement)}
            className="mt-5 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800"
          >
            Unlock Revenue & Cohort Analytics
          </button>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
            <div className="mb-4">
              <h2 className="text-base font-semibold text-slate-900">
                Monthly Revenue Trend (Server-Aggregated)
              </h2>
              <p className="text-xs text-slate-500">
                Gross billing vs. net therapist payout after tier platform fee
              </p>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data.revenueTrend || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="grossInr"
                    name="Gross (INR)"
                    stroke="#0f766e"
                    fill="#ccfbf1"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="netInr"
                    name="Net Payout (INR)"
                    stroke="#115e59"
                    fill="#99f6e4"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
            <div className="mb-4">
              <h2 className="text-base font-semibold text-slate-900">
                Session Outcome Distribution
              </h2>
              <p className="text-xs text-slate-500">
                Aggregated across completed, confirmed, and no-show sessions
              </p>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.sessionBreakdown || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="status" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Sessions" fill="#0f766e" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

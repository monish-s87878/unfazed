import React, { useEffect, useState } from 'react';
import { Download, Layers, Plus } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { ClientPackage, Package, Payment } from '../../types';

export function PaymentsView() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [packages, setPackages] = useState<Package[]>([]);
  const [clientPackages, setClientPackages] = useState<ClientPackage[]>([]);
  const [loading, setLoading] = useState(true);

  const [pkgName, setPkgName] = useState('');
  const [sessionCount, setSessionCount] = useState<3 | 6 | 12>(3);
  const [totalPriceInr, setTotalPriceInr] = useState('4500');
  const [validityDays, setValidityDays] = useState('90');
  const [creating, setCreating] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        payments: Payment[];
        packages: Package[];
        clientPackages: ClientPackage[];
      }>('/api/payments');
      setPayments(res.payments);
      setPackages(res.packages);
      setClientPackages(res.clientPackages);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreatePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await apiRequest('/api/payments/packages', {
        method: 'POST',
        body: JSON.stringify({
          name: pkgName,
          sessionCount,
          totalPriceInr: Number(totalPriceInr),
          validityDays: Number(validityDays),
        }),
      });
      setPkgName('');
      await loadData();
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Session Packages Catalog + Creator */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
            <Layers className="h-4 w-4 text-teal-700" />
            <span>Session Packages (3 / 6 / 12)</span>
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {packages.map((pkg) => (
              <div
                key={pkg.id}
                className="rounded-lg border border-slate-200 bg-slate-50 p-3.5"
              >
                <p className="text-xs font-semibold text-slate-900">{pkg.name}</p>
                <p className="mt-1 font-mono text-lg font-bold text-teal-800 tabular-nums">
                  ₹{pkg.totalPriceInr.toLocaleString('en-IN')}
                </p>
                <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
                  {pkg.sessionCount} sessions · ₹{pkg.perSessionRateInr}/ea · {pkg.validityDays}d
                </p>
              </div>
            ))}
          </div>

          <form
            onSubmit={handleCreatePackage}
            className="mt-5 grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-4"
          >
            <input
              type="text"
              required
              value={pkgName}
              onChange={(e) => setPkgName(e.target.value)}
              placeholder="New package name"
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs sm:col-span-2"
            />
            <select
              value={sessionCount}
              onChange={(e) => setSessionCount(Number(e.target.value) as 3 | 6 | 12)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs"
            >
              <option value={3}>3 Sessions</option>
              <option value={6}>6 Sessions</option>
              <option value={12}>12 Sessions</option>
            </select>
            <input
              type="number"
              min={500}
              required
              value={totalPriceInr}
              onChange={(e) => setTotalPriceInr(e.target.value)}
              placeholder="Total INR"
              className="rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
            />
            <div className="flex items-center gap-2 sm:col-span-4">
              <input
                type="number"
                min={30}
                value={validityDays}
                onChange={(e) => setValidityDays(e.target.value)}
                className="w-28 rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
              />
              <span className="text-xs text-slate-500">days validity</span>
              <button
                type="submit"
                disabled={creating}
                className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Package</span>
              </button>
            </div>
          </form>
        </section>

        {/* Active Client Package Credits */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <h2 className="text-base font-semibold text-slate-900">Active Client Package Balances</h2>
          <div className="mt-4 divide-y divide-slate-100">
            {clientPackages.length === 0 ? (
              <p className="py-6 text-xs text-slate-500">No active client packages yet.</p>
            ) : (
              clientPackages.map((cp) => (
                <div key={cp.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">{cp.clientName}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {cp.packageName} · Expires{' '}
                      {new Date(cp.expiresAt).toLocaleDateString('en-IN')}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold text-teal-800 tabular-nums">
                    {cp.remainingSessions} / {cp.totalSessions} left
                  </span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Payment Ledger & GST Invoices */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Razorpay Payment Ledger & GST Invoices
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Platform fee percentage is dynamically read from SubscriptionTierConfig.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="mt-4 h-40 animate-pulse rounded-lg bg-slate-100" />
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="pb-2.5 font-medium">Invoice</th>
                  <th className="pb-2.5 font-medium">Client</th>
                  <th className="pb-2.5 font-medium">Description</th>
                  <th className="pb-2.5 font-medium">Method</th>
                  <th className="pb-2.5 text-right font-medium">Gross</th>
                  <th className="pb-2.5 text-right font-medium">Fee</th>
                  <th className="pb-2.5 text-right font-medium">Net Payout</th>
                  <th className="pb-2.5 text-right font-medium">PDF</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="py-3 font-mono text-xs font-medium text-slate-900">
                      {p.invoiceNumber}
                    </td>
                    <td className="py-3 text-xs text-slate-800">{p.clientName}</td>
                    <td className="py-3 text-xs text-slate-600">{p.description}</td>
                    <td className="py-3 text-xs text-slate-500">{p.method}</td>
                    <td className="py-3 text-right font-mono text-xs text-slate-900 tabular-nums">
                      ₹{p.grossAmountInr.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 text-right font-mono text-xs text-slate-500 tabular-nums">
                      ₹{p.platformFeeInr.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 text-right font-mono text-xs font-semibold text-teal-800 tabular-nums">
                      ₹{p.netAmountInr.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 text-right">
                      <a
                        href={`/api/payments/invoice/${p.id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>GST PDF</span>
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

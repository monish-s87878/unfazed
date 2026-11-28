import { useState } from 'react';
import { Check, Lock, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { SubscriptionTierId } from '../../types';

export function UpgradeModal() {
  const { upgradePrompt, closeUpgradePrompt, tiers, switchTier } = useAuth();
  const [updatingId, setUpdatingId] = useState<SubscriptionTierId | null>(null);

  if (!upgradePrompt) return null;

  const handleUpgrade = async (tierId: SubscriptionTierId) => {
    setUpdatingId(tierId);
    try {
      await switchTier(tierId);
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="upgrade-modal-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
              <Lock className="h-5 w-5" />
            </div>
            <div>
              <h2 id="upgrade-modal-title" className="text-lg font-semibold text-slate-900">
                Plan Upgrade Required
              </h2>
              <p className="mt-1 text-sm text-slate-600">{upgradePrompt.reason}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeUpgradePrompt}
            className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-3">
          {tiers.map((tier) => {
            const isCurrent = tier.id === upgradePrompt.currentTierId;
            const isRecommended = tier.id === upgradePrompt.recommendedTierId;

            return (
              <div
                key={tier.id}
                className={`flex flex-col justify-between rounded-lg border p-4 ${
                  isRecommended
                    ? 'border-teal-600 bg-teal-50/40'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900">{tier.name}</h3>
                    {isRecommended && (
                      <span className="text-xs font-medium text-teal-700">Recommended</span>
                    )}
                  </div>
                  <p className="mt-2 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                    {tier.monthlyPriceInr === 0
                      ? '₹0'
                      : `₹${tier.monthlyPriceInr.toLocaleString('en-IN')}`}
                    <span className="font-sans text-xs font-normal text-slate-500"> / mo</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {(tier.platformFeeBps / 100).toFixed(1)}% platform fee ·{' '}
                    {tier.maxActiveClients === null
                      ? 'Unlimited clients'
                      : `${tier.maxActiveClients} active clients`}
                  </p>

                  <ul className="mt-4 space-y-2 border-t border-slate-200 pt-3">
                    {tier.highlights.map((item) => (
                      <li key={item} className="flex items-start gap-2 text-xs text-slate-700">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-700" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={isCurrent || updatingId !== null}
                  onClick={() => handleUpgrade(tier.id)}
                  className={`mt-5 w-full rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isCurrent
                      ? 'cursor-default border border-slate-200 bg-slate-100 text-slate-500'
                      : 'bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-60'
                  }`}
                >
                  {isCurrent
                    ? 'Current Plan'
                    : updatingId === tier.id
                    ? 'Activating...'
                    : `Switch to ${tier.name}`}
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex items-center justify-between border-t border-slate-200 pt-4 text-xs text-slate-500">
          <span>
            Centralized Entitlement Check: <code className="font-mono">{upgradePrompt.featureKey}</code>
          </span>
          <button
            type="button"
            onClick={closeUpgradePrompt}
            className="font-medium text-slate-700 hover:text-slate-900"
          >
            Dismiss
          </button>
        </div>
      </div>
    </div>
  );
}

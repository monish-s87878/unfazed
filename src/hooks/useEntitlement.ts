import { useAuth } from '../context/AuthContext';
import { EntitlementDecision, FeatureKey } from '../types';

export function useEntitlement() {
  const { entitlements, openUpgradePrompt } = useAuth();

  const getDecision = (featureKey: FeatureKey): EntitlementDecision => {
    if (!entitlements) {
      return {
        allowed: false,
        featureKey,
        currentTierId: 'starter',
        currentTierName: 'Starter Practice',
        reason: 'Sign in to verify practice entitlements.',
      };
    }
    return entitlements.capabilities[featureKey];
  };

  const canAccess = (featureKey: FeatureKey): boolean => {
    return getDecision(featureKey).allowed;
  };

  const requireOrPrompt = (featureKey: FeatureKey): boolean => {
    const decision = getDecision(featureKey);
    if (!decision.allowed) {
      openUpgradePrompt(decision);
      return false;
    }
    return true;
  };

  return {
    entitlements,
    getDecision,
    canAccess,
    requireOrPrompt,
    openUpgradePrompt,
  };
}

import { dbStore } from '../db/store.ts';
import { FeatureKey, SubscriptionTierConfig, SubscriptionTierId } from '../types.ts';

export interface EntitlementDecision {
  allowed: boolean;
  featureKey: FeatureKey;
  currentTierId: SubscriptionTierId;
  currentTierName: string;
  reason?: string;
  limit?: number | null;
  currentUsage?: number;
  recommendedTierId?: SubscriptionTierId;
  recommendedTierName?: string;
  recommendedPriceInr?: number;
}

export interface ResolvedEntitlements {
  tier: SubscriptionTierConfig;
  usage: {
    activeClients: number;
  };
  capabilities: Record<FeatureKey, EntitlementDecision>;
}

function findUpgradeTier(
  configs: SubscriptionTierConfig[],
  featureKey: FeatureKey,
  currentTierId: SubscriptionTierId
): SubscriptionTierConfig | undefined {
  const ordered = [...configs].sort((a, b) => a.monthlyPriceInr - b.monthlyPriceInr);
  const current = ordered.find((c) => c.id === currentTierId);
  const currentPrice = current?.monthlyPriceInr ?? 0;

  return ordered.find((cfg) => {
    if (cfg.monthlyPriceInr <= currentPrice) return false;
    switch (featureKey) {
      case 'active_client_cap':
        return cfg.maxActiveClients === null || (current?.maxActiveClients !== null && cfg.maxActiveClients > (current?.maxActiveClients ?? 0));
      case 'structured_notes':
        return cfg.allowStructuredNotes;
      case 'advanced_analytics':
        return cfg.allowAdvancedAnalytics;
      case 'waitlist_auto_notify':
        return cfg.allowWaitlistAutoNotify;
      default:
        return false;
    }
  });
}

export const EntitlementService = {
  canAccess(therapistId: string, featureKey: FeatureKey): EntitlementDecision {
    const db = dbStore.getState();
    const therapist = db.therapists.find((t) => t.id === therapistId);
    if (!therapist) {
      return {
        allowed: false,
        featureKey,
        currentTierId: 'starter',
        currentTierName: 'Unknown',
        reason: 'Therapist account not found.',
      };
    }

    const tierConfig = db.tierConfigs.find((t) => t.id === therapist.subscriptionTierId) || db.tierConfigs[0];
    const activeClientsCount = db.clients.filter(
      (c) => c.therapistId === therapistId && (c.status === 'active' || c.status === 'onboarding')
    ).length;

    const upgrade = findUpgradeTier(db.tierConfigs, featureKey, tierConfig.id);

    switch (featureKey) {
      case 'active_client_cap': {
        const cap = tierConfig.maxActiveClients;
        const allowed = cap === null || activeClientsCount < cap;
        return {
          allowed,
          featureKey,
          currentTierId: tierConfig.id,
          currentTierName: tierConfig.name,
          limit: cap,
          currentUsage: activeClientsCount,
          reason: allowed
            ? undefined
            : `Your ${tierConfig.name} plan allows up to ${cap} active clients (${activeClientsCount}/${cap} used).`,
          recommendedTierId: upgrade?.id,
          recommendedTierName: upgrade?.name,
          recommendedPriceInr: upgrade?.monthlyPriceInr,
        };
      }
      case 'structured_notes': {
        const allowed = tierConfig.allowStructuredNotes;
        return {
          allowed,
          featureKey,
          currentTierId: tierConfig.id,
          currentTierName: tierConfig.name,
          reason: allowed
            ? undefined
            : `Structured SOAP and DAP clinical templates require the ${upgrade?.name || 'Growth Practice'} plan or higher.`,
          recommendedTierId: upgrade?.id,
          recommendedTierName: upgrade?.name,
          recommendedPriceInr: upgrade?.monthlyPriceInr,
        };
      }
      case 'advanced_analytics': {
        const allowed = tierConfig.allowAdvancedAnalytics;
        return {
          allowed,
          featureKey,
          currentTierId: tierConfig.id,
          currentTierName: tierConfig.name,
          reason: allowed
            ? undefined
            : `Revenue trend pipelines and no-show cohort analytics require ${upgrade?.name || 'Growth Practice'} or higher.`,
          recommendedTierId: upgrade?.id,
          recommendedTierName: upgrade?.name,
          recommendedPriceInr: upgrade?.monthlyPriceInr,
        };
      }
      case 'waitlist_auto_notify': {
        const allowed = tierConfig.allowWaitlistAutoNotify;
        return {
          allowed,
          featureKey,
          currentTierId: tierConfig.id,
          currentTierName: tierConfig.name,
          reason: allowed
            ? undefined
            : `Automated waitlist slot-freed notifications are unlocked on ${upgrade?.name || 'Practice Pro'}.`,
          recommendedTierId: upgrade?.id,
          recommendedTierName: upgrade?.name,
          recommendedPriceInr: upgrade?.monthlyPriceInr,
        };
      }
      default:
        return {
          allowed: false,
          featureKey,
          currentTierId: tierConfig.id,
          currentTierName: tierConfig.name,
          reason: 'Unknown entitlement key.',
        };
    }
  },

  getTherapistEntitlements(therapistId: string): ResolvedEntitlements {
    const db = dbStore.getState();
    const therapist = db.therapists.find((t) => t.id === therapistId);
    const tier =
      db.tierConfigs.find((t) => t.id === therapist?.subscriptionTierId) || db.tierConfigs[0];
    const activeClients = db.clients.filter(
      (c) => c.therapistId === therapistId && (c.status === 'active' || c.status === 'onboarding')
    ).length;

    return {
      tier,
      usage: {
        activeClients,
      },
      capabilities: {
        active_client_cap: this.canAccess(therapistId, 'active_client_cap'),
        structured_notes: this.canAccess(therapistId, 'structured_notes'),
        advanced_analytics: this.canAccess(therapistId, 'advanced_analytics'),
        waitlist_auto_notify: this.canAccess(therapistId, 'waitlist_auto_notify'),
      },
    };
  },
};

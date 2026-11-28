import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setAuthToken } from '../api/client';
import {
  EntitlementDecision,
  ResolvedEntitlements,
  SubscriptionTierConfig,
  SubscriptionTierId,
  Therapist,
} from '../types';

interface AuthContextValue {
  therapist: Therapist | null;
  entitlements: ResolvedEntitlements | null;
  tiers: SubscriptionTierConfig[];
  loading: boolean;
  upgradePrompt: EntitlementDecision | null;
  openUpgradePrompt: (decision: EntitlementDecision) => void;
  closeUpgradePrompt: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    name: string;
    email: string;
    password: string;
    practiceName: string;
    slug: string;
    city: string;
  }) => Promise<void>;
  demoLogin: () => Promise<void>;
  logout: () => void;
  refreshMe: () => Promise<void>;
  switchTier: (tierId: SubscriptionTierId) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [therapist, setTherapist] = useState<Therapist | null>(null);
  const [entitlements, setEntitlements] = useState<ResolvedEntitlements | null>(null);
  const [tiers, setTiers] = useState<SubscriptionTierConfig[]>([]);
  const [loading, setLoading] = useState<boolean>(false);
  const [upgradePrompt, setUpgradePrompt] = useState<EntitlementDecision | null>(null);

  useEffect(() => {
    apiRequest<{ tiers: SubscriptionTierConfig[] }>('/api/therapists/tiers')
      .then((res) => setTiers(res.tiers))
      .catch(() => {});
  }, []);

  const applySession = useCallback(
    (payload: {
      token?: string;
      therapist: Therapist;
      entitlements: ResolvedEntitlements;
    }) => {
      if (payload.token) {
        setAuthToken(payload.token);
      }
      setTherapist(payload.therapist);
      setEntitlements(payload.entitlements);
    },
    []
  );

  const login = useCallback(
    async (email: string, password: string) => {
      setLoading(true);
      try {
        const res = await apiRequest<{
          token: string;
          therapist: Therapist;
          entitlements: ResolvedEntitlements;
        }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        applySession(res);
      } finally {
        setLoading(false);
      }
    },
    [applySession]
  );

  const register = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      practiceName: string;
      slug: string;
      city: string;
    }) => {
      setLoading(true);
      try {
        const res = await apiRequest<{
          token: string;
          therapist: Therapist;
          entitlements: ResolvedEntitlements;
        }>('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        applySession(res);
      } finally {
        setLoading(false);
      }
    },
    [applySession]
  );

  const demoLogin = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{
        token: string;
        therapist: Therapist;
        entitlements: ResolvedEntitlements;
      }>('/api/auth/demo-login', { method: 'POST' });
      applySession(res);
    } finally {
      setLoading(false);
    }
  }, [applySession]);

  const logout = useCallback(() => {
    setAuthToken(null);
    setTherapist(null);
    setEntitlements(null);
    setUpgradePrompt(null);
  }, []);

  const refreshMe = useCallback(async () => {
    const res = await apiRequest<{
      therapist: Therapist;
      entitlements: ResolvedEntitlements;
    }>('/api/auth/me');
    applySession(res);
  }, [applySession]);

  const switchTier = useCallback(
    async (tierId: SubscriptionTierId) => {
      const res = await apiRequest<{
        therapist: Therapist;
        entitlements: ResolvedEntitlements;
      }>('/api/therapists/subscription', {
        method: 'POST',
        body: JSON.stringify({ tierId }),
      });
      applySession(res);
      setUpgradePrompt(null);
    },
    [applySession]
  );

  const openUpgradePrompt = useCallback((decision: EntitlementDecision) => {
    setUpgradePrompt(decision);
  }, []);

  const closeUpgradePrompt = useCallback(() => {
    setUpgradePrompt(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        therapist,
        entitlements,
        tiers,
        loading,
        upgradePrompt,
        openUpgradePrompt,
        closeUpgradePrompt,
        login,
        register,
        demoLogin,
        logout,
        refreshMe,
        switchTier,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

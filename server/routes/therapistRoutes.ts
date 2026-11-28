import { Router } from 'express';
import { dbStore } from '../db/store.ts';
import { AuthenticatedRequest, authMiddleware } from '../middleware/authMiddleware.ts';
import { EntitlementService } from '../services/entitlementService.ts';
import { SubscriptionTierId } from '../types.ts';
import { generateSlug } from '../utils/slug.ts';

export const therapistRoutes = Router();

therapistRoutes.get('/tiers', (_req, res) => {
  const db = dbStore.getState();
  res.json({ tiers: db.tierConfigs });
});

therapistRoutes.get('/check-slug/:slug', (req, res) => {
  const normalized = generateSlug(req.params.slug);
  const excludeId = String(req.query.excludeId || '');
  const db = dbStore.getState();
  const taken = db.therapists.some((t) => t.slug === normalized && t.id !== excludeId);
  res.json({ slug: normalized, available: !taken });
});

therapistRoutes.get('/public/:slug', (req, res) => {
  const db = dbStore.getState();
  const therapist = db.therapists.find((t) => t.slug === req.params.slug);
  if (!therapist) {
    res.status(404).json({ error: 'Practice page not found.' });
    return;
  }

  const packages = db.packages.filter((p) => p.therapistId === therapist.id && p.active);
  const availability = db.availabilities.find((a) => a.therapistId === therapist.id);

  res.json({
    therapist: {
      id: therapist.id,
      name: therapist.name,
      credentials: therapist.credentials,
      slug: therapist.slug,
      practiceName: therapist.practiceName,
      bio: therapist.bio,
      city: therapist.city,
      timezone: therapist.timezone,
      specializations: therapist.specializations,
      languages: therapist.languages,
      baseSessionRateInr: therapist.baseSessionRateInr,
      customIntakeFields: therapist.customIntakeFields,
    },
    packages,
    allowedDurations: availability?.allowedDurations || [30, 45, 60, 90],
  });
});

therapistRoutes.put('/profile', authMiddleware, async (req: AuthenticatedRequest, res) => {
  const therapistId = req.therapistId!;
  const body = req.body || {};

  const db = dbStore.getState();
  const existing = db.therapists.find((t) => t.id === therapistId);
  if (!existing) {
    res.status(404).json({ error: 'Therapist not found.' });
    return;
  }

  const nextSlug = body.slug ? generateSlug(String(body.slug)) : existing.slug;
  if (db.therapists.some((t) => t.slug === nextSlug && t.id !== therapistId)) {
    res.status(409).json({ error: `The branded link "/${nextSlug}" is already claimed.` });
    return;
  }

  const updated = await dbStore.mutate((state) => {
    const target = state.therapists.find((t) => t.id === therapistId)!;
    if (typeof body.name === 'string' && body.name.trim()) target.name = body.name.trim();
    if (typeof body.credentials === 'string') target.credentials = body.credentials.trim();
    if (typeof body.practiceName === 'string') target.practiceName = body.practiceName.trim();
    if (typeof body.bio === 'string') target.bio = body.bio.trim();
    if (typeof body.city === 'string') target.city = body.city.trim();
    if (typeof body.timezone === 'string') target.timezone = body.timezone.trim();
    if (typeof body.gstin === 'string') target.gstin = body.gstin.trim().toUpperCase();
    if (typeof body.baseSessionRateInr === 'number' && body.baseSessionRateInr >= 100) {
      target.baseSessionRateInr = Math.round(body.baseSessionRateInr);
    }
    if (Array.isArray(body.specializations)) {
      target.specializations = body.specializations.map((s: unknown) => String(s).trim()).filter(Boolean);
    }
    if (Array.isArray(body.languages)) {
      target.languages = body.languages.map((s: unknown) => String(s).trim()).filter(Boolean);
    }
    if (Array.isArray(body.customIntakeFields)) {
      target.customIntakeFields = body.customIntakeFields;
    }
    target.slug = nextSlug;
    const { passwordHash: _removed, ...safe } = target;
    return safe;
  });

  res.json({
    therapist: updated,
    entitlements: EntitlementService.getTherapistEntitlements(therapistId),
  });
});

therapistRoutes.post('/subscription', authMiddleware, async (req: AuthenticatedRequest, res) => {
  const therapistId = req.therapistId!;
  const tierId = String(req.body?.tierId || '') as SubscriptionTierId;

  const db = dbStore.getState();
  const validTier = db.tierConfigs.find((t) => t.id === tierId);
  if (!validTier) {
    res.status(400).json({ error: 'Invalid subscription tier selected.' });
    return;
  }

  const updated = await dbStore.mutate((state) => {
    const target = state.therapists.find((t) => t.id === therapistId);
    if (!target) return null;
    target.subscriptionTierId = tierId;
    const { passwordHash: _removed, ...safe } = target;
    return safe;
  });

  res.json({
    therapist: updated,
    entitlements: EntitlementService.getTherapistEntitlements(therapistId),
  });
});

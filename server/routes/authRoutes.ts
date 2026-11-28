import crypto from 'node:crypto';
import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { dbStore } from '../db/store.ts';
import {
  AuthenticatedRequest,
  authMiddleware,
  signTherapistToken,
} from '../middleware/authMiddleware.ts';
import { EntitlementService } from '../services/entitlementService.ts';
import { Availability, Package, Therapist } from '../types.ts';
import { generateSlug } from '../utils/slug.ts';

export const authRoutes = Router();

function sanitizeTherapist(t: Therapist) {
  const { passwordHash: _removed, ...safe } = t;
  return safe;
}

authRoutes.post('/register', async (req, res) => {
  const { email, password, name, practiceName, slug, city, specializations, languages } =
    req.body || {};

  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanName = String(name || '').trim();
  const cleanPassword = String(password || '');

  if (!cleanEmail || !cleanName || cleanPassword.length < 6) {
    res.status(400).json({
      error: 'Please provide a valid name, email, and a password of at least 6 characters.',
    });
    return;
  }

  const db = dbStore.getState();
  if (db.therapists.some((t) => t.email === cleanEmail)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  let candidateSlug = generateSlug(slug || cleanName);
  if (db.therapists.some((t) => t.slug === candidateSlug)) {
    candidateSlug = `${candidateSlug}-${crypto.randomBytes(2).toString('hex')}`;
  }

  const therapistId = `th_${crypto.randomBytes(6).toString('hex')}`;
  const passwordHash = await bcrypt.hash(cleanPassword, 10);
  const nowIso = new Date().toISOString();

  const newTherapist: Therapist = {
    id: therapistId,
    email: cleanEmail,
    passwordHash,
    name: cleanName,
    credentials: 'Licensed Clinical Psychologist',
    slug: candidateSlug,
    practiceName: String(practiceName || `${cleanName} Therapy`).trim(),
    bio: 'Private practice therapist offering compassionate, evidence-based individual sessions.',
    city: String(city || 'Bengaluru, India').trim(),
    timezone: 'Asia/Kolkata',
    specializations: Array.isArray(specializations) && specializations.length > 0
      ? specializations
      : ['Anxiety & Stress', 'CBT', 'Life Transitions'],
    languages: Array.isArray(languages) && languages.length > 0 ? languages : ['English', 'Hindi'],
    baseSessionRateInr: 1500,
    gstin: '',
    subscriptionTierId: 'starter',
    customIntakeFields: [],
    createdAt: nowIso,
  };

  const defaultAvailability: Availability = {
    therapistId,
    timezone: 'Asia/Kolkata',
    bufferMinutes: 15,
    allowedDurations: [30, 45, 60, 90],
    weeklyTemplate: [
      { dayOfWeek: 0, enabled: false, startTime: '10:00', endTime: '14:00' },
      { dayOfWeek: 1, enabled: true, startTime: '10:00', endTime: '18:00' },
      { dayOfWeek: 2, enabled: true, startTime: '10:00', endTime: '18:00' },
      { dayOfWeek: 3, enabled: true, startTime: '10:00', endTime: '18:00' },
      { dayOfWeek: 4, enabled: true, startTime: '10:00', endTime: '18:00' },
      { dayOfWeek: 5, enabled: true, startTime: '10:00', endTime: '17:00' },
      { dayOfWeek: 6, enabled: false, startTime: '10:00', endTime: '14:00' },
    ],
    overrides: [],
    updatedAt: nowIso,
  };

  const starterPkg: Package = {
    id: `pkg_${crypto.randomBytes(4).toString('hex')}`,
    therapistId,
    name: '3-Session Continuity Pack',
    sessionCount: 3,
    totalPriceInr: 4200,
    perSessionRateInr: 1400,
    validityDays: 60,
    description: 'Three 60-minute sessions with priority scheduling.',
    active: true,
  };

  await dbStore.mutate((state) => {
    state.therapists.push(newTherapist);
    state.availabilities.push(defaultAvailability);
    state.packages.push(starterPkg);
  });

  const token = signTherapistToken(therapistId);
  res.status(201).json({
    token,
    therapist: sanitizeTherapist(newTherapist),
    entitlements: EntitlementService.getTherapistEntitlements(therapistId),
  });
});

authRoutes.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanPassword = String(password || '');

  const db = dbStore.getState();
  const therapist = db.therapists.find((t) => t.email === cleanEmail);
  if (!therapist) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const valid = await bcrypt.compare(cleanPassword, therapist.passwordHash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = signTherapistToken(therapist.id);
  res.json({
    token,
    therapist: sanitizeTherapist(therapist),
    entitlements: EntitlementService.getTherapistEntitlements(therapist.id),
  });
});

authRoutes.post('/demo-login', (_req, res) => {
  const db = dbStore.getState();
  const therapist = db.therapists.find((t) => t.slug === 'dr-sharma') || db.therapists[0];
  if (!therapist) {
    res.status(404).json({ error: 'Demo therapist not found.' });
    return;
  }
  const token = signTherapistToken(therapist.id);
  res.json({
    token,
    therapist: sanitizeTherapist(therapist),
    entitlements: EntitlementService.getTherapistEntitlements(therapist.id),
  });
});

authRoutes.get('/me', authMiddleware, (req: AuthenticatedRequest, res) => {
  const db = dbStore.getState();
  const therapist = db.therapists.find((t) => t.id === req.therapistId);
  if (!therapist) {
    res.status(404).json({ error: 'Therapist not found.' });
    return;
  }

  res.json({
    therapist: sanitizeTherapist(therapist),
    entitlements: EntitlementService.getTherapistEntitlements(therapist.id),
  });
});

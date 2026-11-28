import crypto from 'node:crypto';
import { Router } from 'express';
import { dbStore } from '../db/store.ts';
import { AuthenticatedRequest, authMiddleware } from '../middleware/authMiddleware.ts';
import { EntitlementService } from '../services/entitlementService.ts';
import { NotificationService } from '../services/notificationService.ts';
import { SchedulingService } from '../services/schedulingService.ts';
import { Client, Session, SessionStatus, WaitlistEntry } from '../types.ts';

export const schedulingRoutes = Router();

schedulingRoutes.get('/availability', authMiddleware, (req: AuthenticatedRequest, res) => {
  const db = dbStore.getState();
  const availability = db.availabilities.find((a) => a.therapistId === req.therapistId);
  res.json({ availability });
});

schedulingRoutes.put('/availability', authMiddleware, async (req: AuthenticatedRequest, res) => {
  const therapistId = req.therapistId!;
  const { timezone, bufferMinutes, allowedDurations, weeklyTemplate, overrides } = req.body || {};

  const updated = await dbStore.mutate((db) => {
    let av = db.availabilities.find((a) => a.therapistId === therapistId);
    if (!av) {
      av = {
        therapistId,
        timezone: 'Asia/Kolkata',
        bufferMinutes: 15,
        allowedDurations: [30, 45, 60, 90],
        weeklyTemplate: [],
        overrides: [],
        updatedAt: new Date().toISOString(),
      };
      db.availabilities.push(av);
    }
    if (typeof timezone === 'string' && timezone) av.timezone = timezone;
    if (typeof bufferMinutes === 'number' && bufferMinutes >= 0 && bufferMinutes <= 60) {
      av.bufferMinutes = Math.round(bufferMinutes);
    }
    if (Array.isArray(allowedDurations) && allowedDurations.length > 0) {
      av.allowedDurations = allowedDurations.map(Number).filter((n) => [30, 45, 60, 90].includes(n));
    }
    if (Array.isArray(weeklyTemplate)) {
      av.weeklyTemplate = weeklyTemplate;
    }
    if (Array.isArray(overrides)) {
      av.overrides = overrides;
    }
    av.updatedAt = new Date().toISOString();
    return av;
  });

  res.json({ availability: updated });
});

schedulingRoutes.get('/slots/:slug', (req, res) => {
  const db = dbStore.getState();
  const therapist = db.therapists.find((t) => t.slug === req.params.slug);
  if (!therapist) {
    res.status(404).json({ error: 'Therapist not found.' });
    return;
  }

  const duration = Number(req.query.duration || 60);
  const clientTimezone = String(req.query.timezone || therapist.timezone || 'Asia/Kolkata');
  const daysAhead = Math.min(21, Math.max(1, Number(req.query.days || 14)));

  const slots = SchedulingService.getOpenSlots({
    therapistId: therapist.id,
    durationMinutes: duration,
    clientTimezone,
    daysAhead,
  });

  res.json({
    therapistTimezone: therapist.timezone,
    clientTimezone,
    slots,
  });
});

schedulingRoutes.post('/book', async (req, res) => {
  const {
    slug,
    startIso,
    durationMinutes,
    clientName,
    clientEmail,
    clientPhone,
    clientTimezone,
    mode,
    paymentId,
    clientPackageId,
    intake,
  } = req.body || {};

  const db = dbStore.getState();
  const therapist = db.therapists.find((t) => t.slug === slug);
  if (!therapist) {
    res.status(404).json({ error: 'Therapist practice not found.' });
    return;
  }

  const duration = Number(durationMinutes || 60);
  if (!startIso || !clientName || !clientEmail) {
    res.status(400).json({ error: 'Slot time, client name, and email are required.' });
    return;
  }

  if (
    SchedulingService.hasSlotConflict({
      therapistId: therapist.id,
      startIso: String(startIso),
      durationMinutes: duration,
    })
  ) {
    res.status(409).json({
      error: 'That slot was just booked by another client. Please choose a different time.',
    });
    return;
  }

  const cleanEmail = String(clientEmail).trim().toLowerCase();
  const startMs = new Date(startIso).getTime();
  const endIso = new Date(startMs + duration * 60_000).toISOString();
  const sessionId = `ses_${crypto.randomBytes(6).toString('hex')}`;

  const result = await dbStore.mutate((state) => {
    let client = state.clients.find(
      (c) => c.therapistId === therapist.id && c.email.toLowerCase() === cleanEmail
    );

    if (!client) {
      client = {
        id: `cl_${crypto.randomBytes(5).toString('hex')}`,
        therapistId: therapist.id,
        name: String(clientName).trim(),
        email: cleanEmail,
        phone: String(clientPhone || '').trim(),
        timezone: String(clientTimezone || therapist.timezone),
        status: 'active',
        tags: ['Online Booking'],
        intake: intake
          ? {
              ...intake,
              consentAccepted: Boolean(intake.consentAccepted),
              consentTimestamp: intake.consentTimestamp || new Date().toISOString(),
            }
          : null,
        createdAt: new Date().toISOString(),
        lastSessionAt: startIso,
      };
      state.clients.unshift(client);
    } else {
      client.lastSessionAt = startIso;
      if (intake && intake.consentAccepted) {
        client.intake = {
          ...intake,
          consentAccepted: true,
          consentTimestamp: intake.consentTimestamp || new Date().toISOString(),
        };
      }
      if (client.status === 'onboarding') {
        client.status = 'active';
      }
    }

    let resolvedAmount = Math.round((therapist.baseSessionRateInr * duration) / 60);
    let usedPackageId: string | null = null;

    if (clientPackageId) {
      const pkg = state.clientPackages.find(
        (cp) =>
          cp.id === clientPackageId &&
          cp.therapistId === therapist.id &&
          cp.clientId === client!.id &&
          cp.remainingSessions > 0 &&
          new Date(cp.expiresAt).getTime() > Date.now()
      );
      if (pkg) {
        pkg.remainingSessions -= 1;
        usedPackageId = pkg.id;
        const origPkg = state.packages.find((p) => p.id === pkg.packageId);
        resolvedAmount = origPkg?.perSessionRateInr ?? resolvedAmount;
      }
    }

    if (paymentId) {
      const pay = state.payments.find((p) => p.id === paymentId);
      if (pay) {
        pay.sessionId = sessionId;
        resolvedAmount = pay.grossAmountInr;
      }
    }

    const newSession: Session = {
      id: sessionId,
      therapistId: therapist.id,
      clientId: client.id,
      startIso: new Date(startIso).toISOString(),
      endIso,
      durationMinutes: duration,
      status: 'confirmed',
      mode: mode === 'in_person' ? 'in_person' : 'video',
      meetingLink: `https://meet.unfazed.in/room/${sessionId}`,
      amountInr: resolvedAmount,
      paymentId: paymentId || null,
      clientPackageId: usedPackageId,
      clientTimezone: String(clientTimezone || therapist.timezone),
      createdAt: new Date().toISOString(),
    };

    state.sessions.push(newSession);
    return { session: newSession, client };
  });

  await NotificationService.emitBookingConfirmed({
    therapistId: therapist.id,
    therapistName: therapist.name,
    clientId: result.client.id,
    clientName: result.client.name,
    clientEmail: result.client.email,
    clientPhone: result.client.phone,
    startIso: result.session.startIso,
    durationMinutes: duration,
  });

  res.status(201).json(result);
});

schedulingRoutes.get('/sessions', authMiddleware, (req: AuthenticatedRequest, res) => {
  const db = dbStore.getState();
  const sessions = db.sessions
    .filter((s) => s.therapistId === req.therapistId)
    .map((s) => {
      const client = db.clients.find((c) => c.id === s.clientId);
      return {
        ...s,
        clientName: client?.name || 'Client',
        clientEmail: client?.email || '',
      };
    })
    .sort((a, b) => new Date(b.startIso).getTime() - new Date(a.startIso).getTime());

  res.json({ sessions });
});

schedulingRoutes.patch('/sessions/:id/status', authMiddleware, async (req: AuthenticatedRequest, res) => {
  const therapistId = req.therapistId!;
  const status = String(req.body?.status || '') as SessionStatus;
  if (!['confirmed', 'completed', 'cancelled', 'no_show'].includes(status)) {
    res.status(400).json({ error: 'Invalid session status.' });
    return;
  }

  const db = dbStore.getState();
  const target = db.sessions.find((s) => s.id === req.params.id && s.therapistId === therapistId);
  if (!target) {
    res.status(404).json({ error: 'Session not found.' });
    return;
  }

  await dbStore.mutate((state) => {
    const ses = state.sessions.find((s) => s.id === req.params.id)!;
    ses.status = status;
  });

  const therapist = db.therapists.find((t) => t.id === therapistId)!;
  const client = db.clients.find((c) => c.id === target.clientId);

  if (status === 'completed' && client) {
    await NotificationService.emitSessionFollowup({
      therapistId,
      clientId: client.id,
      clientName: client.name,
      clientEmail: client.email,
    });
  }

  let waitlistNotifiedCount = 0;
  if (status === 'cancelled') {
    const autoNotifyGate = EntitlementService.canAccess(therapistId, 'waitlist_auto_notify');
    if (autoNotifyGate.allowed) {
      const pendingWaitlist = db.waitlist.filter(
        (w) => w.therapistId === therapistId && !w.notified
      );
      for (const entry of pendingWaitlist) {
        await NotificationService.emitWaitlistSlotFreed({
          therapistId,
          therapistName: therapist.name,
          recipientName: entry.clientName,
          recipientEmail: entry.clientEmail,
          freedIso: target.startIso,
        });
        await dbStore.mutate((state) => {
          const item = state.waitlist.find((w) => w.id === entry.id);
          if (item) item.notified = true;
        });
        waitlistNotifiedCount++;
      }
    }
  }

  res.json({
    session: { ...target, status },
    waitlistNotifiedCount,
  });
});

schedulingRoutes.get('/waitlist', authMiddleware, (req: AuthenticatedRequest, res) => {
  const db = dbStore.getState();
  const entries = db.waitlist.filter((w) => w.therapistId === req.therapistId);
  res.json({ waitlist: entries });
});

schedulingRoutes.post('/waitlist', async (req, res) => {
  const { slug, clientName, clientEmail, clientPhone, preferredDuration, preferredWindow } =
    req.body || {};

  const db = dbStore.getState();
  const therapist = db.therapists.find((t) => t.slug === slug);
  if (!therapist) {
    res.status(404).json({ error: 'Practice not found.' });
    return;
  }

  if (!clientName || !clientEmail) {
    res.status(400).json({ error: 'Name and email are required to join the waitlist.' });
    return;
  }

  const entry: WaitlistEntry = {
    id: `wl_${crypto.randomBytes(5).toString('hex')}`,
    therapistId: therapist.id,
    clientName: String(clientName).trim(),
    clientEmail: String(clientEmail).trim().toLowerCase(),
    clientPhone: String(clientPhone || '').trim(),
    preferredDuration: Number(preferredDuration || 60),
    preferredWindow: String(preferredWindow || 'Flexible'),
    notified: false,
    createdAt: new Date().toISOString(),
  };

  await dbStore.mutate((state) => {
    state.waitlist.unshift(entry);
  });

  res.status(201).json({ entry });
});

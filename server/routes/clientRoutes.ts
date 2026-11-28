import crypto from 'node:crypto';
import { Router } from 'express';
import { dbStore } from '../db/store.ts';
import { AuthenticatedRequest, authMiddleware } from '../middleware/authMiddleware.ts';
import { requireEntitlement } from '../middleware/entitlementMiddleware.ts';
import { NotificationService } from '../services/notificationService.ts';
import { Client } from '../types.ts';

export const clientRoutes = Router();

clientRoutes.get('/', authMiddleware, (req: AuthenticatedRequest, res) => {
  const db = dbStore.getState();
  const clients = db.clients
    .filter((c) => c.therapistId === req.therapistId)
    .map((client) => {
      const clientSessions = db.sessions.filter((s) => s.clientId === client.id);
      const clientPayments = db.payments.filter(
        (p) => p.clientId === client.id && p.status === 'captured'
      );
      const activePackages = db.clientPackages.filter(
        (cp) => cp.clientId === client.id && cp.remainingSessions > 0
      );
      return {
        ...client,
        sessionCount: clientSessions.length,
        totalSpentInr: clientPayments.reduce((sum, p) => sum + p.grossAmountInr, 0),
        remainingPackageSessions: activePackages.reduce(
          (sum, cp) => sum + cp.remainingSessions,
          0
        ),
      };
    });

  res.json({ clients });
});

clientRoutes.post(
  '/',
  authMiddleware,
  requireEntitlement('active_client_cap'),
  async (req: AuthenticatedRequest, res) => {
    const therapistId = req.therapistId!;
    const { name, email, phone, timezone, status, tags, intake } = req.body || {};

    if (!name || !email) {
      res.status(400).json({ error: 'Client name and email are required.' });
      return;
    }

    const cleanEmail = String(email).trim().toLowerCase();
    const db = dbStore.getState();
    if (
      db.clients.some(
        (c) => c.therapistId === therapistId && c.email.toLowerCase() === cleanEmail
      )
    ) {
      res.status(409).json({ error: 'A client with this email already exists in your CRM.' });
      return;
    }

    const newClient: Client = {
      id: `cl_${crypto.randomBytes(5).toString('hex')}`,
      therapistId,
      name: String(name).trim(),
      email: cleanEmail,
      phone: String(phone || '').trim(),
      timezone: String(timezone || 'Asia/Kolkata'),
      status: status || 'active',
      tags: Array.isArray(tags) ? tags.map((t: unknown) => String(t).trim()).filter(Boolean) : [],
      intake: intake || null,
      createdAt: new Date().toISOString(),
      lastSessionAt: null,
    };

    await dbStore.mutate((state) => {
      state.clients.unshift(newClient);
    });

    res.status(201).json({ client: newClient });
  }
);

clientRoutes.get('/:id', authMiddleware, (req: AuthenticatedRequest, res) => {
  const therapistId = req.therapistId!;
  const db = dbStore.getState();
  const client = db.clients.find(
    (c) => c.id === req.params.id && c.therapistId === therapistId
  );
  if (!client) {
    res.status(404).json({ error: 'Client not found.' });
    return;
  }

  const sessions = db.sessions
    .filter((s) => s.clientId === client.id && s.therapistId === therapistId)
    .sort((a, b) => new Date(b.startIso).getTime() - new Date(a.startIso).getTime());

  const payments = db.payments
    .filter((p) => p.clientId === client.id && p.therapistId === therapistId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const notes = db.notes
    .filter((n) => n.clientId === client.id && n.therapistId === therapistId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const packages = db.clientPackages.filter(
    (cp) => cp.clientId === client.id && cp.therapistId === therapistId
  );

  res.json({
    client,
    sessions,
    payments,
    notes,
    packages,
  });
});

clientRoutes.put('/:id', authMiddleware, async (req: AuthenticatedRequest, res) => {
  const therapistId = req.therapistId!;
  const { status, tags, phone, timezone } = req.body || {};

  const updated = await dbStore.mutate((state) => {
    const client = state.clients.find(
      (c) => c.id === req.params.id && c.therapistId === therapistId
    );
    if (!client) return null;
    if (status && ['active', 'onboarding', 'paused', 'completed'].includes(status)) {
      client.status = status;
    }
    if (Array.isArray(tags)) {
      client.tags = tags.map((t: unknown) => String(t).trim()).filter(Boolean);
    }
    if (typeof phone === 'string') client.phone = phone.trim();
    if (typeof timezone === 'string') client.timezone = timezone.trim();
    return client;
  });

  if (!updated) {
    res.status(404).json({ error: 'Client not found.' });
    return;
  }
  res.json({ client: updated });
});

clientRoutes.post('/public/:slug/intake', async (req, res) => {
  const db = dbStore.getState();
  const therapist = db.therapists.find((t) => t.slug === req.params.slug);
  if (!therapist) {
    res.status(404).json({ error: 'Practice not found.' });
    return;
  }

  const { name, email, phone, timezone, intake } = req.body || {};
  if (!name || !email || !intake?.presentingConcern || !intake?.consentAccepted) {
    res.status(400).json({
      error: 'Name, email, presenting concern, and digital consent acceptance are required.',
    });
    return;
  }

  const cleanEmail = String(email).trim().toLowerCase();
  const consentTimestamp = new Date().toISOString();

  const savedClient = await dbStore.mutate((state) => {
    let client = state.clients.find(
      (c) => c.therapistId === therapist.id && c.email.toLowerCase() === cleanEmail
    );

    const intakeRecord = {
      age: String(intake.age || ''),
      gender: String(intake.gender || ''),
      occupation: String(intake.occupation || ''),
      emergencyContact: String(intake.emergencyContact || ''),
      presentingConcern: String(intake.presentingConcern),
      previousTherapyHistory: String(intake.previousTherapyHistory || ''),
      goals: String(intake.goals || ''),
      customResponses: intake.customResponses || {},
      consentAccepted: true,
      consentTimestamp,
      consentIp: req.ip || 'web-client',
    };

    if (!client) {
      client = {
        id: `cl_${crypto.randomBytes(5).toString('hex')}`,
        therapistId: therapist.id,
        name: String(name).trim(),
        email: cleanEmail,
        phone: String(phone || '').trim(),
        timezone: String(timezone || 'Asia/Kolkata'),
        status: 'onboarding',
        tags: ['Intake Completed'],
        intake: intakeRecord,
        createdAt: new Date().toISOString(),
        lastSessionAt: null,
      };
      state.clients.unshift(client);
    } else {
      client.name = String(name).trim();
      client.phone = String(phone || client.phone).trim();
      client.intake = intakeRecord;
      if (!client.tags.includes('Intake Completed')) {
        client.tags.push('Intake Completed');
      }
    }

    return client;
  });

  await NotificationService.dispatch({
    therapistId: therapist.id,
    clientId: savedClient.id,
    eventType: 'intake_submitted',
    channel: 'email',
    recipient: therapist.email,
    subject: `New Clinical Intake & Consent: ${savedClient.name}`,
    message: `${savedClient.name} completed digital intake and consent (${consentTimestamp}).`,
  });

  res.status(201).json({ client: savedClient });
});

// Client Portal lookup endpoint — strictly omits private notes
clientRoutes.get('/public/:slug/portal', (req, res) => {
  const email = String(req.query.email || '').trim().toLowerCase();
  const db = dbStore.getState();
  const therapist = db.therapists.find((t) => t.slug === req.params.slug);
  if (!therapist) {
    res.status(404).json({ error: 'Practice not found.' });
    return;
  }

  if (!email) {
    res.status(400).json({ error: 'Client email query parameter is required.' });
    return;
  }

  const client = db.clients.find(
    (c) => c.therapistId === therapist.id && c.email.toLowerCase() === email
  );

  if (!client) {
    res.status(404).json({ error: 'No client record found for this email under this practice.' });
    return;
  }

  const sessions = db.sessions
    .filter((s) => s.therapistId === therapist.id && s.clientId === client.id)
    .sort((a, b) => new Date(b.startIso).getTime() - new Date(a.startIso).getTime());

  const payments = db.payments
    .filter((p) => p.therapistId === therapist.id && p.clientId === client.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const clientPackages = db.clientPackages.filter(
    (cp) => cp.therapistId === therapist.id && cp.clientId === client.id
  );

  // Strictly filter for shared notes only on client-facing routes
  const sharedNotes = db.notes
    .filter(
      (n) => n.therapistId === therapist.id && n.clientId === client.id && n.type === 'shared'
    )
    .map((n) => ({
      id: n.id,
      title: n.title,
      type: n.type,
      format: n.format,
      body: n.body,
      structuredData: n.structuredData,
      createdAt: n.createdAt,
      updatedAt: n.updatedAt,
    }));

  res.json({
    client,
    sessions,
    payments,
    packages: clientPackages,
    sharedNotes,
  });
});

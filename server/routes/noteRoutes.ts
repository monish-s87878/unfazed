import crypto from 'node:crypto';
import { Router } from 'express';
import { dbStore } from '../db/store.ts';
import { AuthenticatedRequest, authMiddleware } from '../middleware/authMiddleware.ts';
import { EntitlementService } from '../services/entitlementService.ts';
import { NoteFormat, NoteVisibility, SessionNote } from '../types.ts';

export const noteRoutes = Router();

// Therapist-authenticated route: returns BOTH private and shared clinical notes
noteRoutes.get('/', authMiddleware, (req: AuthenticatedRequest, res) => {
  const therapistId = req.therapistId!;
  const clientIdFilter = req.query.clientId ? String(req.query.clientId) : null;
  const db = dbStore.getState();

  const notes = db.notes
    .filter((n) => {
      if (n.therapistId !== therapistId) return false;
      if (clientIdFilter && n.clientId !== clientIdFilter) return false;
      return true;
    })
    .map((n) => {
      const client = db.clients.find((c) => c.id === n.clientId);
      return {
        ...n,
        clientName: client?.name || 'Client',
      };
    })
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  res.json({ notes });
});

noteRoutes.post('/', authMiddleware, async (req: AuthenticatedRequest, res) => {
  const therapistId = req.therapistId!;
  const { clientId, sessionId, title, type, format, body, structuredData } = req.body || {};

  if (!clientId || !title) {
    res.status(400).json({ error: 'Client and note title are required.' });
    return;
  }

  const noteFormat: NoteFormat = ['freeform', 'soap', 'dap'].includes(format)
    ? format
    : 'freeform';

  // Verify subscription entitlement for structured SOAP / DAP templates
  if (noteFormat !== 'freeform') {
    const decision = EntitlementService.canAccess(therapistId, 'structured_notes');
    if (!decision.allowed) {
      res.status(403).json({
        error: decision.reason,
        code: 'ENTITLEMENT_REQUIRED',
        entitlement: decision,
      });
      return;
    }
  }

  const visibility: NoteVisibility = type === 'shared' ? 'shared' : 'private';
  const nowIso = new Date().toISOString();

  const newNote: SessionNote = {
    id: `note_${crypto.randomBytes(5).toString('hex')}`,
    therapistId,
    clientId: String(clientId),
    sessionId: sessionId ? String(sessionId) : null,
    title: String(title).trim(),
    type: visibility,
    format: noteFormat,
    body: String(body || '').trim(),
    structuredData: noteFormat !== 'freeform' ? structuredData : undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  await dbStore.mutate((state) => {
    state.notes.unshift(newNote);
  });

  res.status(201).json({ note: newNote });
});

noteRoutes.put('/:id', authMiddleware, async (req: AuthenticatedRequest, res) => {
  const therapistId = req.therapistId!;
  const { title, type, format, body, structuredData } = req.body || {};

  const noteFormat: NoteFormat | undefined = ['freeform', 'soap', 'dap'].includes(format)
    ? format
    : undefined;

  if (noteFormat && noteFormat !== 'freeform') {
    const decision = EntitlementService.canAccess(therapistId, 'structured_notes');
    if (!decision.allowed) {
      res.status(403).json({
        error: decision.reason,
        code: 'ENTITLEMENT_REQUIRED',
        entitlement: decision,
      });
      return;
    }
  }

  const updated = await dbStore.mutate((state) => {
    const note = state.notes.find(
      (n) => n.id === req.params.id && n.therapistId === therapistId
    );
    if (!note) return null;
    if (typeof title === 'string' && title.trim()) note.title = title.trim();
    if (type === 'private' || type === 'shared') note.type = type;
    if (noteFormat) note.format = noteFormat;
    if (typeof body === 'string') note.body = body;
    if (structuredData !== undefined) note.structuredData = structuredData;
    note.updatedAt = new Date().toISOString();
    return note;
  });

  if (!updated) {
    res.status(404).json({ error: 'Clinical note not found.' });
    return;
  }

  res.json({ note: updated });
});

// Client-facing serializer route: STRICTLY enforces type === 'shared' at the API layer
noteRoutes.get('/public/:slug/shared', (req, res) => {
  const clientEmail = String(req.query.email || '').trim().toLowerCase();
  const db = dbStore.getState();
  const therapist = db.therapists.find((t) => t.slug === req.params.slug);
  if (!therapist) {
    res.status(404).json({ error: 'Practice not found.' });
    return;
  }

  const client = db.clients.find(
    (c) => c.therapistId === therapist.id && c.email.toLowerCase() === clientEmail
  );
  if (!client) {
    res.json({ notes: [] });
    return;
  }

  // Private notes are NEVER serialized or returned on client-facing routes
  const sharedNotes = db.notes
    .filter(
      (n) =>
        n.therapistId === therapist.id &&
        n.clientId === client.id &&
        n.type === 'shared'
    )
    .map((n) => ({
      id: n.id,
      title: n.title,
      type: 'shared' as const,
      format: n.format,
      body: n.body,
      structuredData: n.structuredData,
      createdAt: n.createdAt,
      updatedAt: n.updatedAt,
    }));

  res.json({ notes: sharedNotes });
});

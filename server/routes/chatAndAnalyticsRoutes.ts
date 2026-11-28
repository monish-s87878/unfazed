import { Router } from 'express';
import { format } from 'date-fns';
import { dbStore } from '../db/store.ts';
import { AuthenticatedRequest, authMiddleware } from '../middleware/authMiddleware.ts';
import { EntitlementService } from '../services/entitlementService.ts';

export const chatRoutes = Router();
export const analyticsRoutes = Router();

chatRoutes.get('/threads', authMiddleware, (req: AuthenticatedRequest, res) => {
  const therapistId = req.therapistId!;
  const db = dbStore.getState();

  const clients = db.clients.filter((c) => c.therapistId === therapistId);
  const threads = clients.map((client) => {
    const msgs = db.messages.filter(
      (m) => m.therapistId === therapistId && m.clientId === client.id
    );
    const lastMessage = msgs[msgs.length - 1] || null;
    const unreadCount = msgs.filter((m) => m.senderRole === 'client' && !m.read).length;
    return {
      clientId: client.id,
      clientName: client.name,
      clientEmail: client.email,
      status: client.status,
      lastMessage,
      unreadCount,
    };
  });

  res.json({ threads });
});

chatRoutes.get('/messages/:therapistId/:clientId', (req, res) => {
  const { therapistId, clientId } = req.params;
  const db = dbStore.getState();
  const messages = db.messages.filter(
    (m) => m.therapistId === therapistId && m.clientId === clientId
  );
  res.json({ messages });
});

chatRoutes.get('/notifications', authMiddleware, (req: AuthenticatedRequest, res) => {
  const db = dbStore.getState();
  const notifications = db.notifications
    .filter((n) => n.therapistId === req.therapistId)
    .slice(0, 40);
  res.json({ notifications });
});

// Server-side aggregation pipeline for practice analytics
analyticsRoutes.get('/summary', authMiddleware, (req: AuthenticatedRequest, res) => {
  const therapistId = req.therapistId!;
  const db = dbStore.getState();

  const entitlement = EntitlementService.canAccess(therapistId, 'advanced_analytics');

  const therapistSessions = db.sessions.filter((s) => s.therapistId === therapistId);
  const therapistPayments = db.payments.filter(
    (p) => p.therapistId === therapistId && p.status === 'captured'
  );
  const therapistClients = db.clients.filter((c) => c.therapistId === therapistId);

  const totalGrossRevenueInr = therapistPayments.reduce((s, p) => s + p.grossAmountInr, 0);
  const totalNetRevenueInr = therapistPayments.reduce((s, p) => s + p.netAmountInr, 0);
  const totalPlatformFeeInr = therapistPayments.reduce((s, p) => s + p.platformFeeInr, 0);

  const activeClientsCount = therapistClients.filter(
    (c) => c.status === 'active' || c.status === 'onboarding'
  ).length;

  const finishedSessions = therapistSessions.filter(
    (s) => s.status === 'completed' || s.status === 'no_show'
  );
  const noShowCount = finishedSessions.filter((s) => s.status === 'no_show').length;
  const noShowRatePercent =
    finishedSessions.length > 0
      ? Number(((noShowCount / finishedSessions.length) * 100).toFixed(1))
      : 0;

  const basicOverview = {
    totalGrossRevenueInr,
    totalNetRevenueInr,
    totalPlatformFeeInr,
    activeClientsCount,
    totalSessionsCount: therapistSessions.length,
    upcomingSessionsCount: therapistSessions.filter((s) => s.status === 'confirmed').length,
    noShowRatePercent,
  };

  if (!entitlement.allowed) {
    res.json({
      entitlement,
      overview: basicOverview,
      revenueTrend: null,
      sessionBreakdown: null,
      packageUtilization: null,
    });
    return;
  }

  // Aggregation pipeline 1: Monthly revenue trend
  const monthBuckets = new Map<string, { month: string; grossInr: number; netInr: number; sessions: number }>();
  for (const p of therapistPayments) {
    const dt = new Date(p.capturedAt || p.createdAt);
    const key = format(dt, 'yyyy-MM');
    const label = format(dt, 'MMM yyyy');
    const current = monthBuckets.get(key) || { month: label, grossInr: 0, netInr: 0, sessions: 0 };
    current.grossInr += p.grossAmountInr;
    current.netInr += p.netAmountInr;
    monthBuckets.set(key, current);
  }
  for (const s of therapistSessions) {
    const dt = new Date(s.startIso);
    const key = format(dt, 'yyyy-MM');
    const label = format(dt, 'MMM yyyy');
    const current = monthBuckets.get(key) || { month: label, grossInr: 0, netInr: 0, sessions: 0 };
    current.sessions += 1;
    monthBuckets.set(key, current);
  }

  const revenueTrend = Array.from(monthBuckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([, v]) => v);

  // Aggregation pipeline 2: Session status distribution
  const statusMap = new Map<string, number>();
  for (const s of therapistSessions) {
    statusMap.set(s.status, (statusMap.get(s.status) || 0) + 1);
  }
  const sessionBreakdown = Array.from(statusMap.entries()).map(([status, count]) => ({
    status,
    count,
  }));

  // Aggregation pipeline 3: Package utilization
  const activePacks = db.clientPackages.filter((cp) => cp.therapistId === therapistId);
  const packageUtilization = activePacks.map((cp) => ({
    packageName: cp.packageName,
    used: cp.totalSessions - cp.remainingSessions,
    remaining: cp.remainingSessions,
  }));

  res.json({
    entitlement,
    overview: basicOverview,
    revenueTrend,
    sessionBreakdown,
    packageUtilization,
  });
});

analyticsRoutes.post('/reset-demo', async (_req, res) => {
  await dbStore.resetDemoSeed();
  res.json({ reset: true });
});

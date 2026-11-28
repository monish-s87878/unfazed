import crypto from 'node:crypto';
import { Router } from 'express';
import { addDays } from 'date-fns';
import { dbStore } from '../db/store.ts';
import { AuthenticatedRequest, authMiddleware } from '../middleware/authMiddleware.ts';
import { buildGstInvoicePdf } from '../services/invoiceService.ts';
import { NotificationService } from '../services/notificationService.ts';
import { PaymentService } from '../services/paymentService.ts';
import { ClientPackage, Package } from '../types.ts';

export const paymentRoutes = Router();

paymentRoutes.get('/packages/:slug', (req, res) => {
  const db = dbStore.getState();
  const therapist = db.therapists.find((t) => t.slug === req.params.slug);
  if (!therapist) {
    res.status(404).json({ error: 'Practice not found.' });
    return;
  }
  const packages = db.packages.filter((p) => p.therapistId === therapist.id && p.active);
  res.json({ packages });
});

paymentRoutes.post('/packages', authMiddleware, async (req: AuthenticatedRequest, res) => {
  const therapistId = req.therapistId!;
  const { name, sessionCount, totalPriceInr, validityDays, description } = req.body || {};
  const count = Number(sessionCount);
  if (!name || ![3, 6, 12].includes(count) || !totalPriceInr || Number(totalPriceInr) < 100) {
    res.status(400).json({
      error: 'Package requires a name, session count (3, 6, or 12), and valid total price.',
    });
    return;
  }

  const total = Math.round(Number(totalPriceInr));
  const pkg: Package = {
    id: `pkg_${crypto.randomBytes(5).toString('hex')}`,
    therapistId,
    name: String(name).trim(),
    sessionCount: count as 3 | 6 | 12,
    totalPriceInr: total,
    perSessionRateInr: Math.round(total / count),
    validityDays: Number(validityDays || 90),
    description: String(description || `${count} therapy sessions`).trim(),
    active: true,
  };

  await dbStore.mutate((state) => {
    state.packages.push(pkg);
  });

  res.status(201).json({ package: pkg });
});

paymentRoutes.get('/', authMiddleware, (req: AuthenticatedRequest, res) => {
  const db = dbStore.getState();
  const payments = db.payments
    .filter((p) => p.therapistId === req.therapistId)
    .map((p) => {
      const client = db.clients.find((c) => c.id === p.clientId);
      return {
        ...p,
        clientName: client?.name || 'Client',
        clientEmail: client?.email || '',
      };
    });

  const packages = db.packages.filter((pkg) => pkg.therapistId === req.therapistId);
  const clientPackages = db.clientPackages
    .filter((cp) => cp.therapistId === req.therapistId)
    .map((cp) => {
      const client = db.clients.find((c) => c.id === cp.clientId);
      return {
        ...cp,
        clientName: client?.name || 'Client',
      };
    });

  res.json({ payments, packages, clientPackages });
});

paymentRoutes.post('/create-order', async (req, res) => {
  const { slug, clientName, clientEmail, clientPhone, durationMinutes, packageId } = req.body || {};

  const db = dbStore.getState();
  const therapist = db.therapists.find((t) => t.slug === slug);
  if (!therapist) {
    res.status(404).json({ error: 'Practice not found.' });
    return;
  }

  if (!clientName || !clientEmail) {
    res.status(400).json({ error: 'Client name and email are required.' });
    return;
  }

  const cleanEmail = String(clientEmail).trim().toLowerCase();
  const client = await dbStore.mutate((state) => {
    let existing = state.clients.find(
      (c) => c.therapistId === therapist.id && c.email.toLowerCase() === cleanEmail
    );
    if (!existing) {
      existing = {
        id: `cl_${crypto.randomBytes(5).toString('hex')}`,
        therapistId: therapist.id,
        name: String(clientName).trim(),
        email: cleanEmail,
        phone: String(clientPhone || '').trim(),
        timezone: therapist.timezone,
        status: 'onboarding',
        tags: ['Checkout'],
        intake: null,
        createdAt: new Date().toISOString(),
        lastSessionAt: null,
      };
      state.clients.unshift(existing);
    }
    return existing;
  });

  let amountInr = Math.round((therapist.baseSessionRateInr * Number(durationMinutes || 60)) / 60);
  let description = `Individual Therapy Session (${Number(durationMinutes || 60)} min)`;

  if (packageId) {
    const pkg = db.packages.find((p) => p.id === packageId && p.therapistId === therapist.id);
    if (!pkg) {
      res.status(404).json({ error: 'Selected package not found.' });
      return;
    }
    amountInr = pkg.totalPriceInr;
    description = `${pkg.name} (${pkg.sessionCount} Sessions)`;
  }

  const orderPayload = await PaymentService.createOrder({
    therapistId: therapist.id,
    clientId: client.id,
    amountInr,
    description,
    packageId: packageId || null,
  });

  // Sign checkout token in Razorpay test mode
  const testCheckoutProof = orderPayload.razorpayOrder.isTestMode
    ? PaymentService.signTestPayment(orderPayload.razorpayOrder.id, `pay_rzp_${orderPayload.payment.id}`)
    : undefined;

  res.status(201).json({
    ...orderPayload,
    clientId: client.id,
    testCheckoutProof,
  });
});

async function finalizeCapturedPayment(params: {
  orderId: string;
  gatewayTransactionId: string;
  method: string;
}) {
  const db = dbStore.getState();
  const payment = db.payments.find((p) => p.orderId === params.orderId);
  if (!payment) return null;
  if (payment.status === 'captured') return payment;

  let createdClientPackage: ClientPackage | null = null;

  await dbStore.mutate((state) => {
    const target = state.payments.find((p) => p.orderId === params.orderId)!;
    target.status = 'captured';
    target.gatewayTransactionId = params.gatewayTransactionId;
    target.method = params.method || 'UPI';
    target.capturedAt = new Date().toISOString();

    if (target.packageId) {
      const pkg = state.packages.find((p) => p.id === target.packageId);
      if (pkg) {
        createdClientPackage = {
          id: `cpkg_${crypto.randomBytes(5).toString('hex')}`,
          therapistId: target.therapistId,
          clientId: target.clientId,
          packageId: pkg.id,
          packageName: pkg.name,
          totalSessions: pkg.sessionCount,
          remainingSessions: pkg.sessionCount,
          purchasedAt: new Date().toISOString(),
          expiresAt: addDays(new Date(), pkg.validityDays).toISOString(),
          paymentId: target.id,
        };
        state.clientPackages.unshift(createdClientPackage);
      }
    }
  });

  const client = db.clients.find((c) => c.id === payment.clientId);
  if (client) {
    await NotificationService.emitPaymentCaptured({
      therapistId: payment.therapistId,
      clientId: client.id,
      clientName: client.name,
      clientEmail: client.email,
      amountInr: payment.grossAmountInr,
      invoiceNumber: payment.invoiceNumber,
      method: params.method || 'UPI',
    });
  }

  return { payment, clientPackage: createdClientPackage };
}

paymentRoutes.post('/verify', async (req, res) => {
  const { orderId, razorpayPaymentId, razorpaySignature, method } = req.body || {};
  if (!orderId || !razorpayPaymentId || !razorpaySignature) {
    res.status(400).json({ error: 'Missing orderId, paymentId, or signature.' });
    return;
  }

  const valid = PaymentService.verifyCheckoutSignature(
    String(orderId),
    String(razorpayPaymentId),
    String(razorpaySignature)
  );
  if (!valid) {
    res.status(400).json({ error: 'Payment signature verification failed.' });
    return;
  }

  const finalized = await finalizeCapturedPayment({
    orderId: String(orderId),
    gatewayTransactionId: String(razorpayPaymentId),
    method: String(method || 'UPI (Test Mode)'),
  });

  if (!finalized) {
    res.status(404).json({ error: 'Payment order not found.' });
    return;
  }

  res.json(finalized);
});

// Razorpay server-to-server webhook handler
paymentRoutes.post('/webhook', async (req, res) => {
  const signature = String(req.headers['x-razorpay-signature'] || '');
  const rawBody = JSON.stringify(req.body || {});

  if (!signature || !PaymentService.verifyWebhookSignature(rawBody, signature)) {
    res.status(400).json({ error: 'Invalid webhook signature.' });
    return;
  }

  const event = req.body?.event;
  if (event === 'payment.captured') {
    const entity = req.body?.payload?.payment?.entity;
    if (entity?.order_id && entity?.id) {
      await finalizeCapturedPayment({
        orderId: String(entity.order_id),
        gatewayTransactionId: String(entity.id),
        method: String(entity.method || 'Razorpay Webhook'),
      });
    }
  }

  res.json({ received: true });
});

paymentRoutes.get('/invoice/:paymentId', async (req, res) => {
  const db = dbStore.getState();
  const payment = db.payments.find((p) => p.id === req.params.paymentId);
  if (!payment) {
    res.status(404).json({ error: 'Payment record not found.' });
    return;
  }

  const therapist = db.therapists.find((t) => t.id === payment.therapistId);
  const client = db.clients.find((c) => c.id === payment.clientId);
  if (!therapist || !client) {
    res.status(404).json({ error: 'Associated therapist or client record missing.' });
    return;
  }

  const pdfBuffer = await buildGstInvoicePdf({ payment, therapist, client });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${payment.invoiceNumber}.pdf"`
  );
  res.send(pdfBuffer);
});

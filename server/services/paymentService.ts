import crypto from 'node:crypto';
import { PLATFORM_CONFIG } from '../config/platform.ts';
import { getRazorpayClient } from '../config/razorpay.ts';
import { dbStore } from '../db/store.ts';
import { Payment } from '../types.ts';

export const PaymentService = {
  calculateAmounts(grossAmountInr: number, platformFeeBps: number): {
    grossAmountInr: number;
    gstAmountInr: number;
    platformFeeInr: number;
    netAmountInr: number;
  } {
    const gstMultiplier = PLATFORM_CONFIG.gstRatePercent / (100 + PLATFORM_CONFIG.gstRatePercent);
    const gstAmountInr = Math.round(grossAmountInr * gstMultiplier);
    const platformFeeInr = Math.round((grossAmountInr * platformFeeBps) / 10_000);
    const netAmountInr = Math.max(0, grossAmountInr - platformFeeInr);
    return {
      grossAmountInr,
      gstAmountInr,
      platformFeeInr,
      netAmountInr,
    };
  },

  async createOrder(params: {
    therapistId: string;
    clientId: string;
    amountInr: number;
    description: string;
    sessionId?: string | null;
    packageId?: string | null;
  }): Promise<{
    payment: Payment;
    razorpayOrder: {
      id: string;
      amountPaise: number;
      currency: 'INR';
      keyId: string;
      isTestMode: boolean;
    };
  }> {
    const db = dbStore.getState();
    const therapist = db.therapists.find((t) => t.id === params.therapistId);
    const tier =
      db.tierConfigs.find((tc) => tc.id === therapist?.subscriptionTierId) || db.tierConfigs[0];

    const amounts = this.calculateAmounts(params.amountInr, tier.platformFeeBps);
    const invoiceSeq = String(db.payments.length + 101).padStart(4, '0');
    const invoiceNumber = `INV-2026-${invoiceSeq}`;

    const razorpay = getRazorpayClient();
    let orderId = `order_rzp_${crypto.randomBytes(6).toString('hex')}`;
    let isTestMode = true;

    if (razorpay) {
      const rzpOrder = await razorpay.orders.create({
        amount: params.amountInr * 100,
        currency: 'INR',
        receipt: invoiceNumber,
        notes: {
          therapistId: params.therapistId,
          clientId: params.clientId,
        },
      });
      orderId = rzpOrder.id;
      isTestMode = false;
    }

    const payment: Payment = {
      id: `pay_${crypto.randomBytes(6).toString('hex')}`,
      therapistId: params.therapistId,
      clientId: params.clientId,
      sessionId: params.sessionId ?? null,
      packageId: params.packageId ?? null,
      orderId,
      gatewayTransactionId: null,
      ...amounts,
      currency: 'INR',
      status: 'created',
      method: 'Pending',
      invoiceNumber,
      description: params.description,
      createdAt: new Date().toISOString(),
      capturedAt: null,
    };

    await dbStore.mutate((state) => {
      state.payments.unshift(payment);
    });

    return {
      payment,
      razorpayOrder: {
        id: orderId,
        amountPaise: params.amountInr * 100,
        currency: 'INR',
        keyId: PLATFORM_CONFIG.razorpayKeyId || 'rzp_test_unfazed_local',
        isTestMode,
      },
    };
  },

  signTestPayment(orderId: string, paymentId: string): string {
    const secret = PLATFORM_CONFIG.razorpayKeySecret || 'unfazed_test_secret';
    return crypto.createHmac('sha256', secret).update(`${orderId}|${paymentId}`).digest('hex');
  },

  verifyCheckoutSignature(orderId: string, paymentId: string, signature: string): boolean {
    const expected = this.signTestPayment(orderId, paymentId);
    if (expected.length !== signature.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
  },

  verifyWebhookSignature(rawBody: string, signatureHeader: string): boolean {
    const expected = crypto
      .createHmac('sha256', PLATFORM_CONFIG.razorpayWebhookSecret)
      .update(rawBody)
      .digest('hex');
    if (expected.length !== signatureHeader.length) return false;
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signatureHeader));
  },
};

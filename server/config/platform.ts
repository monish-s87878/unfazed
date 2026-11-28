import crypto from 'node:crypto';

const runtimeJwtFallback = crypto.randomBytes(32).toString('hex');

export const PLATFORM_CONFIG = {
  jwtSecret: process.env.JWT_SECRET || runtimeJwtFallback,
  jwtExpiresIn: '7d' as const,
  gstRatePercent: Number(process.env.PLATFORM_GST_RATE_PERCENT || 18),
  sacCode: '999312', // Psychological & mental health counseling services SAC
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || '',
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || '',
  razorpayWebhookSecret:
    process.env.RAZORPAY_WEBHOOK_SECRET || 'unfazed_test_webhook_secret',
  isLiveRazorpayConfigured(): boolean {
    return Boolean(this.razorpayKeyId && this.razorpayKeySecret);
  },
};

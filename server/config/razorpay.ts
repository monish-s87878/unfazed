import Razorpay from 'razorpay';
import { PLATFORM_CONFIG } from './platform.ts';

let client: Razorpay | null = null;

export function getRazorpayClient(): Razorpay | null {
  if (!PLATFORM_CONFIG.isLiveRazorpayConfigured()) {
    return null;
  }
  if (!client) {
    client = new Razorpay({
      key_id: PLATFORM_CONFIG.razorpayKeyId,
      key_secret: PLATFORM_CONFIG.razorpayKeySecret,
    });
  }
  return client;
}

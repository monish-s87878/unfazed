import { useState } from 'react';
import { CreditCard, ShieldCheck, X } from 'lucide-react';
import { apiRequest } from '../../api/client';
import { Payment } from '../../types';

interface RazorpayTestModalProps {
  open: boolean;
  therapistName: string;
  order: {
    id: string;
    amountPaise: number;
    keyId: string;
  };
  payment: Payment;
  testCheckoutProof?: string;
  onSuccess: (capturedPayment: Payment, clientPackageId?: string) => void;
  onClose: () => void;
}

export function RazorpayTestModal({
  open,
  therapistName,
  order,
  payment,
  testCheckoutProof,
  onSuccess,
  onClose,
}: RazorpayTestModalProps) {
  const [method, setMethod] = useState<'UPI (GPay)' | 'Card (Visa Test)' | 'Netbanking (HDFC)'>(
    'UPI (GPay)'
  );
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handlePay = async () => {
    setProcessing(true);
    setError('');
    try {
      const razorpayPaymentId = `pay_rzp_${payment.id}`;
      const res = await apiRequest<{
        payment: Payment;
        clientPackage?: { id: string } | null;
      }>('/api/payments/verify', {
        method: 'POST',
        body: JSON.stringify({
          orderId: order.id,
          razorpayPaymentId,
          razorpaySignature: testCheckoutProof || '',
          method,
        }),
      });
      onSuccess(res.payment, res.clientPackage?.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Payment verification failed.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between bg-teal-800 px-5 py-4 text-white">
          <div>
            <p className="text-xs text-teal-100">Razorpay Test Mode</p>
            <h3 className="text-base font-semibold">{therapistName}</h3>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-lg font-semibold tabular-nums">
              ₹{payment.grossAmountInr.toLocaleString('en-IN')}
            </span>
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1 text-teal-100 hover:bg-teal-700 hover:text-white"
              aria-label="Cancel payment"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="space-y-4 p-5">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
            <div className="flex items-center justify-between">
              <span>Item</span>
              <span className="font-medium text-slate-900">{payment.description}</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between">
              <span>Order Reference</span>
              <span className="font-mono text-slate-800">{order.id}</span>
            </div>
            <div className="mt-1.5 flex items-center justify-between">
              <span>Includes 18% GST</span>
              <span className="font-mono tabular-nums text-slate-800">
                ₹{payment.gstAmountInr.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Select Test Payment Instrument
            </label>
            <div className="mt-2 grid gap-2">
              {(['UPI (GPay)', 'Card (Visa Test)', 'Netbanking (HDFC)'] as const).map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setMethod(opt)}
                  className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left text-sm transition-colors ${
                    method === opt
                      ? 'border-teal-600 bg-teal-50/60 font-medium text-teal-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <CreditCard className="h-4 w-4 text-teal-700" />
                    <span>{opt}</span>
                  </span>
                  <span className="text-xs text-slate-500">Test Mode</span>
                </button>
              ))}
            </div>
          </div>

          {error && (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          <button
            type="button"
            disabled={processing}
            onClick={handlePay}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>
              {processing
                ? 'Verifying Signature...'
                : `Pay ₹${payment.grossAmountInr.toLocaleString('en-IN')}`}
            </span>
          </button>

          <p className="text-center text-xs text-slate-500">
            Razorpay Test Gateway · Verified checkout & instant GST invoice generation.
          </p>
        </div>
      </div>
    </div>
  );
}

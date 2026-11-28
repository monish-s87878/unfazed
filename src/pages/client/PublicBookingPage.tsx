import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Globe,
  Layers,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { apiRequest } from '../../api/client';
import { RazorpayTestModal } from '../../components/common/RazorpayTestModal';
import { AvailableSlot, IntakeFieldConfig, Package, Payment, Session } from '../../types';
import { loadRazorpayScript } from '../../utils/loadRazorpay';

interface PublicPracticeResponse {
  therapist: {
    id: string;
    name: string;
    credentials: string;
    slug: string;
    practiceName: string;
    bio: string;
    city: string;
    timezone: string;
    specializations: string[];
    languages: string[];
    baseSessionRateInr: number;
    customIntakeFields: IntakeFieldConfig[];
  };
  packages: Package[];
  allowedDurations: number[];
}

const COMMON_TIMEZONES = [
  'Asia/Kolkata',
  'Asia/Dubai',
  'Asia/Singapore',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
];

export function PublicBookingPage() {
  const { slug = 'dr-sharma' } = useParams<{ slug: string }>();

  const [practice, setPractice] = useState<PublicPracticeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [activeTab, setActiveTab] = useState<'session' | 'packages' | 'waitlist'>('session');
  const [duration, setDuration] = useState<number>(60);
  const [clientTimezone, setClientTimezone] = useState<string>(() => {
    try {
      return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
    } catch {
      return 'Asia/Kolkata';
    }
  });
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string>('');
  const [selectedSlot, setSelectedSlot] = useState<AvailableSlot | null>(null);

  // Intake & Consent form state
  const [clientName, setClientName] = useState('');
  const [clientEmail, setClientEmail] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [age, setAge] = useState('');
  const [occupation, setOccupation] = useState('');
  const [presentingConcern, setPresentingConcern] = useState('');
  const [previousTherapyHistory, setPreviousTherapyHistory] = useState('');
  const [customResponses, setCustomResponses] = useState<Record<string, string>>({});
  const [consentAccepted, setConsentAccepted] = useState(false);

  // Waitlist form state
  const [waitlistWindow, setWaitlistWindow] = useState('Weekday evenings (6 PM - 8 PM IST)');
  const [waitlistSaved, setWaitlistSaved] = useState(false);

  // Payment / Confirmation state
  const [checkoutState, setCheckoutState] = useState<{
    open: boolean;
    order: { id: string; amountPaise: number; keyId: string };
    payment: Payment;
    testCheckoutProof?: string;
    pendingBookingSlot: AvailableSlot | null;
    pendingPackage: Package | null;
  } | null>(null);

  const [confirmedResult, setConfirmedResult] = useState<{
    type: 'session' | 'package';
    session?: Session;
    payment: Payment;
    packageName?: string;
  } | null>(null);

  const [copiedLink, setCopiedLink] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    apiRequest<PublicPracticeResponse>(`/api/therapists/public/${encodeURIComponent(slug)}`)
      .then((res) => {
        setPractice(res);
        document.title = `${res.therapist.name} — ${res.therapist.practiceName} | Unfazed`;
        if (res.allowedDurations.length > 0 && !res.allowedDurations.includes(60)) {
          setDuration(res.allowedDurations[0]);
        }
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  const fetchSlots = async () => {
    if (!practice) return;
    setSlotsLoading(true);
    try {
      const res = await apiRequest<{ slots: AvailableSlot[] }>(
        `/api/scheduling/slots/${encodeURIComponent(slug)}?duration=${duration}&timezone=${encodeURIComponent(
          clientTimezone
        )}&days=10`
      );
      setSlots(res.slots);
      const days = Array.from(new Set(res.slots.map((s) => s.dateKeyClient)));
      if (days.length > 0 && !days.includes(selectedDay)) {
        setSelectedDay(days[0]);
      }
    } finally {
      setSlotsLoading(false);
    }
  };

  useEffect(() => {
    if (practice) {
      fetchSlots();
    }
  }, [practice, duration, clientTimezone]);

  const dayGroups = useMemo(() => {
    const map = new Map<string, AvailableSlot[]>();
    for (const slot of slots) {
      const list = map.get(slot.dateKeyClient) || [];
      list.push(slot);
      map.set(slot.dateKeyClient, list);
    }
    return map;
  }, [slots]);

  const dayKeys = useMemo(() => Array.from(dayGroups.keys()), [dayGroups]);
  const daySlots = dayGroups.get(selectedDay) || [];

  const sessionPriceInr = practice
    ? Math.round((practice.therapist.baseSessionRateInr * duration) / 60)
    : 1800;

  const handleCopyShareLink = () => {
    const url = window.location.href;
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const finalizeAfterPayment = async (
    capturedPayment: Payment,
    bookingSlot: AvailableSlot | null,
    purchasedPackage: Package | null
  ) => {
    if (!practice) return;

    if (bookingSlot) {
      const bookingRes = await apiRequest<{ session: Session }>('/api/scheduling/book', {
        method: 'POST',
        body: JSON.stringify({
          slug: practice.therapist.slug,
          startIso: bookingSlot.startIso,
          durationMinutes: duration,
          clientName,
          clientEmail,
          clientPhone,
          clientTimezone,
          mode: 'video',
          paymentId: capturedPayment.id,
          intake: {
            age,
            occupation,
            presentingConcern,
            previousTherapyHistory,
            customResponses,
            consentAccepted: true,
            consentTimestamp: new Date().toISOString(),
          },
        }),
      });

      setConfirmedResult({
        type: 'session',
        session: bookingRes.session,
        payment: capturedPayment,
      });
      setSelectedSlot(null);
      await fetchSlots();
    } else if (purchasedPackage) {
      setConfirmedResult({
        type: 'package',
        payment: capturedPayment,
        packageName: purchasedPackage.name,
      });
    }
  };

  const launchCheckout = async (params: {
    orderRes: {
      payment: Payment;
      razorpayOrder: { id: string; amountPaise: number; keyId: string; isTestMode: boolean };
      testCheckoutProof?: string;
    };
    bookingSlot: AvailableSlot | null;
    purchasedPackage: Package | null;
  }) => {
    const { orderRes, bookingSlot, purchasedPackage } = params;
    if (!practice) return;

    if (!orderRes.razorpayOrder.isTestMode) {
      const loaded = await loadRazorpayScript();
      if (loaded && window.Razorpay) {
        const rzp = new window.Razorpay({
          key: orderRes.razorpayOrder.keyId,
          amount: orderRes.razorpayOrder.amountPaise,
          currency: 'INR',
          name: practice.therapist.practiceName,
          description: orderRes.payment.description,
          order_id: orderRes.razorpayOrder.id,
          prefill: {
            name: clientName,
            email: clientEmail,
            contact: clientPhone,
          },
          theme: { color: '#0F766E' },
          handler: async (response) => {
            try {
              const verified = await apiRequest<{ payment: Payment }>('/api/payments/verify', {
                method: 'POST',
                body: JSON.stringify({
                  orderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                  method: 'Razorpay Checkout',
                }),
              });
              await finalizeAfterPayment(verified.payment, bookingSlot, purchasedPackage);
            } catch (err) {
              setError(err instanceof Error ? err.message : 'Payment verification failed.');
            }
          },
        });
        rzp.open();
        return;
      }
    }

    setCheckoutState({
      open: true,
      order: orderRes.razorpayOrder,
      payment: orderRes.payment,
      testCheckoutProof: orderRes.testCheckoutProof,
      pendingBookingSlot: bookingSlot,
      pendingPackage: purchasedPackage,
    });
  };

  const handleBookAndPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!practice || !selectedSlot) return;
    if (!consentAccepted) {
      setError('Please review and accept the digital therapy consent before booking.');
      return;
    }

    setError('');
    setSubmitting(true);
    try {
      const orderRes = await apiRequest<{
        payment: Payment;
        razorpayOrder: { id: string; amountPaise: number; keyId: string; isTestMode: boolean };
        testCheckoutProof?: string;
      }>('/api/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({
          slug: practice.therapist.slug,
          clientName,
          clientEmail,
          clientPhone,
          durationMinutes: duration,
        }),
      });

      await launchCheckout({
        orderRes,
        bookingSlot: selectedSlot,
        purchasedPackage: null,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to start booking checkout.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBuyPackage = async (pkg: Package) => {
    if (!practice) return;
    if (!clientName.trim() || !clientEmail.trim()) {
      setError('Enter your name and email below before purchasing a session package.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const orderRes = await apiRequest<{
        payment: Payment;
        razorpayOrder: { id: string; amountPaise: number; keyId: string; isTestMode: boolean };
        testCheckoutProof?: string;
      }>('/api/payments/create-order', {
        method: 'POST',
        body: JSON.stringify({
          slug: practice.therapist.slug,
          clientName,
          clientEmail,
          clientPhone,
          packageId: pkg.id,
        }),
      });

      await launchCheckout({
        orderRes,
        bookingSlot: null,
        purchasedPackage: pkg,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to initiate package checkout.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePaymentSuccess = async (capturedPayment: Payment) => {
    if (!checkoutState) return;
    await finalizeAfterPayment(
      capturedPayment,
      checkoutState.pendingBookingSlot,
      checkoutState.pendingPackage
    );
    setCheckoutState(null);
  };

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!practice) return;
    setError('');
    try {
      await apiRequest('/api/scheduling/waitlist', {
        method: 'POST',
        body: JSON.stringify({
          slug: practice.therapist.slug,
          clientName,
          clientEmail,
          clientPhone,
          preferredDuration: duration,
          preferredWindow: waitlistWindow,
        }),
      });
      setWaitlistSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not join waitlist.');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-16">
        <div className="h-44 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    );
  }

  if (notFound || !practice) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <h1 className="text-2xl font-bold text-slate-900">Practice Link Not Found</h1>
        <p className="mt-2 text-sm text-slate-600">
          No therapist profile matches <span className="font-mono">/{slug}</span>.
        </p>
        <Link
          to="/dr-sharma"
          className="mt-6 inline-flex rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800"
        >
          Visit Dr. Sharma’s Practice
        </Link>
      </div>
    );
  }

  const { therapist, packages, allowedDurations } = practice;
  const initials = therapist.name
    .split(' ')
    .filter((p) => !p.startsWith('Dr'))
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase() || 'DS';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* 3-Zone Top Bar Contract */}
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-8 px-6 py-4">
          <Link
            to={`/${therapist.slug}`}
            className="font-display text-lg font-bold tracking-tight text-teal-800 whitespace-nowrap shrink-0"
          >
            Unfazed
          </Link>

          <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
            <a href="#about" className="hover:text-teal-800 whitespace-nowrap shrink-0">
              About
            </a>
            <a href="#book" className="hover:text-teal-800 whitespace-nowrap shrink-0">
              Schedule
            </a>
            <Link
              to={`/portal/${therapist.slug}`}
              className="hover:text-teal-800 whitespace-nowrap shrink-0"
            >
              Client Portal
            </Link>
          </nav>

          <Link
            to="/auth"
            className="rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 whitespace-nowrap shrink-0"
          >
            Therapist Hub
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl space-y-8 px-6 py-10">
        {/* Branded Hero Card */}
        <section id="about" className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-start">
            <div className="flex items-start gap-5">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-teal-800 font-display text-xl font-bold text-white">
                {initials}
              </div>
              <div>
                <p className="text-xs font-medium text-teal-700">{therapist.practiceName}</p>
                <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {therapist.name}
                </h1>
                <p className="mt-1 text-sm text-slate-600">{therapist.credentials}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>{therapist.city}</span>
                  <span aria-hidden="true">·</span>
                  <span>{therapist.languages.join(', ')}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-medium text-slate-800 tabular-nums">
                    ₹{therapist.baseSessionRateInr.toLocaleString('en-IN')} / 60 min
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{copiedLink ? 'Link Copied' : `unfazed.in/${therapist.slug}`}</span>
              </button>
              <Link
                to={`/portal/${therapist.slug}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal-700 px-3 py-2 text-xs font-semibold text-teal-800 transition-colors hover:bg-teal-50 whitespace-nowrap"
              >
                <span>Client Portal</span>
              </Link>
            </div>
          </div>

          <p className="mt-6 max-w-3xl text-sm leading-relaxed text-slate-700">{therapist.bio}</p>

          <div className="mt-5 border-t border-slate-200 pt-4 text-xs text-slate-600">
            <span className="font-semibold text-slate-900">Specializations: </span>
            <span>{therapist.specializations.join(' · ')}</span>
          </div>
        </section>

        {/* Booking Confirmation Banner */}
        {confirmedResult && (
          <section className="rounded-xl border border-teal-600 bg-white p-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-teal-700" />
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {confirmedResult.type === 'session'
                      ? 'Session Confirmed & Invoice Ready'
                      : `${confirmedResult.packageName} Activated`}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {confirmedResult.type === 'session' && confirmedResult.session
                      ? `Booked for ${new Date(confirmedResult.session.startIso).toLocaleString()} (${clientTimezone}). That slot is now locked from other clients.`
                      : 'Your session credits have been added to your Client Portal.'}
                  </p>
                  {confirmedResult.session && (
                    <p className="mt-2 inline-flex items-center gap-1.5 font-mono text-xs text-teal-800">
                      <Video className="h-3.5 w-3.5" />
                      <span>Room: {confirmedResult.session.meetingLink}</span>
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={`/api/payments/invoice/${confirmedResult.payment.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>GST Invoice ({confirmedResult.payment.invoiceNumber})</span>
                </a>
                <Link
                  to={`/portal/${therapist.slug}?email=${encodeURIComponent(clientEmail)}`}
                  className="inline-flex items-center rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  Open Client Portal
                </Link>
              </div>
            </div>
          </section>
        )}

        {/* Interactive Booking / Packages / Waitlist */}
        <section id="book" className="rounded-xl border border-slate-200 bg-white p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                Book a Session or Therapy Package
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Real-time availability converted automatically to your local timezone.
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setActiveTab('session')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'session'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Single Session
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('packages')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'packages'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Session Packages
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('waitlist')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  activeTab === 'waitlist'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Join Waitlist
              </button>
            </div>
          </div>

          {activeTab === 'session' && (
            <div className="mt-6 space-y-6">
              {/* Duration & Timezone Controls */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Session Duration
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {allowedDurations.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setDuration(d);
                          setSelectedSlot(null);
                        }}
                        className={`rounded-lg border px-3.5 py-2 font-mono text-xs font-medium transition-colors tabular-nums ${
                          duration === d
                            ? 'border-teal-700 bg-teal-700 text-white'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {d} min
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                    <Globe className="h-3.5 w-3.5 text-teal-700" />
                    <span>Your Local Timezone</span>
                  </label>
                  <select
                    value={clientTimezone}
                    onChange={(e) => {
                      setClientTimezone(e.target.value);
                      setSelectedSlot(null);
                    }}
                    className="mt-2 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:border-teal-600 focus:outline-none"
                  >
                    {!COMMON_TIMEZONES.includes(clientTimezone) && (
                      <option value={clientTimezone}>{clientTimezone}</option>
                    )}
                    {COMMON_TIMEZONES.map((tz) => (
                      <option key={tz} value={tz}>
                        {tz}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Date & Slot Picker */}
              {slotsLoading ? (
                <div className="h-32 animate-pulse rounded-lg bg-slate-100" />
              ) : dayKeys.length === 0 ? (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center">
                  <p className="text-sm font-medium text-slate-800">
                    No open slots available in the next 10 days.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('waitlist')}
                    className="mt-3 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                  >
                    Join Priority Waitlist
                  </button>
                </div>
              ) : (
                <div className="grid gap-6 md:grid-cols-12">
                  <div className="md:col-span-5">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                      <Calendar className="h-3.5 w-3.5 text-teal-700" />
                      <span>Select Date</span>
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {dayKeys.map((dk) => {
                        const dateObj = new Date(`${dk}T12:00:00Z`);
                        const label = dateObj.toLocaleDateString('en-US', {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                        });
                        const count = dayGroups.get(dk)?.length || 0;
                        return (
                          <button
                            key={dk}
                            type="button"
                            onClick={() => {
                              setSelectedDay(dk);
                              setSelectedSlot(null);
                            }}
                            className={`rounded-lg border px-3 py-2 text-left transition-colors ${
                              selectedDay === dk
                                ? 'border-teal-700 bg-teal-50/70 text-teal-900'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <div className="text-xs font-semibold">{label}</div>
                            <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                              {count} slots
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="md:col-span-7">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                      <Clock className="h-3.5 w-3.5 text-teal-700" />
                      <span>Available Times ({clientTimezone})</span>
                    </p>
                    <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {daySlots.map((slot) => {
                        const active = selectedSlot?.startIso === slot.startIso;
                        return (
                          <button
                            key={slot.startIso}
                            type="button"
                            onClick={() => setSelectedSlot(slot)}
                            className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                              active
                                ? 'border-teal-700 bg-teal-700 text-white'
                                : 'border-slate-200 bg-white text-slate-800 hover:border-teal-600'
                            }`}
                          >
                            <div className="font-mono text-xs font-semibold tabular-nums">
                              {slot.clientLocalLabel}
                            </div>
                            {clientTimezone !== therapist.timezone && (
                              <div
                                className={`mt-0.5 font-mono text-[10px] tabular-nums ${
                                  active ? 'text-teal-100' : 'text-slate-400'
                                }`}
                              >
                                {slot.therapistLocalLabel} IST
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Compliance Intake & Consent Form */}
              {selectedSlot && (
                <form
                  onSubmit={handleBookAndPay}
                  className="space-y-4 border-t border-slate-200 pt-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        Client Intake & Digital Consent
                      </h3>
                      <p className="text-xs text-slate-500">
                        Selected: {selectedDay} at {selectedSlot.clientLocalLabel} ({duration} min)
                      </p>
                    </div>
                    <span className="font-mono text-base font-semibold text-teal-800 tabular-nums">
                      ₹{sessionPriceInr.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        Full Name *
                      </label>
                      <input
                        type="text"
                        required
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder="Aarav Mehta"
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Email *</label>
                      <input
                        type="email"
                        required
                        value={clientEmail}
                        onChange={(e) => setClientEmail(e.target.value)}
                        placeholder="you@example.in"
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">
                        WhatsApp / Phone
                      </label>
                      <input
                        type="tel"
                        value={clientPhone}
                        onChange={(e) => setClientPhone(e.target.value)}
                        placeholder="+91 98201 00000"
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Age</label>
                      <input
                        type="text"
                        value={age}
                        onChange={(e) => setAge(e.target.value)}
                        placeholder="e.g., 28"
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700">Occupation</label>
                      <input
                        type="text"
                        value={occupation}
                        onChange={(e) => setOccupation(e.target.value)}
                        placeholder="e.g., Product Designer"
                        className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Presenting Concern & Goals *
                    </label>
                    <textarea
                      required
                      rows={3}
                      value={presentingConcern}
                      onChange={(e) => setPresentingConcern(e.target.value)}
                      placeholder="Briefly describe what brings you to therapy and what you hope to work on."
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Previous Therapy History (Optional)
                    </label>
                    <input
                      type="text"
                      value={previousTherapyHistory}
                      onChange={(e) => setPreviousTherapyHistory(e.target.value)}
                      placeholder="Any prior counseling or therapy experience"
                      className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>

                  {therapist.customIntakeFields.map((field) => (
                    <div key={field.id}>
                      <label className="block text-xs font-medium text-slate-700">
                        {field.label} {field.required ? '*' : ''}
                      </label>
                      {field.type === 'select' ? (
                        <select
                          required={field.required}
                          value={customResponses[field.id] || ''}
                          onChange={(e) =>
                            setCustomResponses((prev) => ({
                              ...prev,
                              [field.id]: e.target.value,
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                        >
                          <option value="">Select an option</option>
                          {(field.options || []).map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                        </select>
                      ) : field.type === 'textarea' ? (
                        <textarea
                          rows={2}
                          required={field.required}
                          value={customResponses[field.id] || ''}
                          onChange={(e) =>
                            setCustomResponses((prev) => ({
                              ...prev,
                              [field.id]: e.target.value,
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                        />
                      ) : (
                        <input
                          type="text"
                          required={field.required}
                          value={customResponses[field.id] || ''}
                          onChange={(e) =>
                            setCustomResponses((prev) => ({
                              ...prev,
                              [field.id]: e.target.value,
                            }))
                          }
                          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                        />
                      )}
                    </div>
                  ))}

                  <label className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={consentAccepted}
                      onChange={(e) => setConsentAccepted(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-700 focus:ring-teal-600"
                    />
                    <span>
                      <strong>Digital Informed Consent:</strong> I consent to confidential
                      tele-therapy / in-person sessions with {therapist.name}. I understand my
                      clinical records are stored securely and cancellations require 24-hour notice.
                    </span>
                  </label>

                  {error && (
                    <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      {error}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setSelectedSlot(null)}
                      className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Change Time
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
                    >
                      <ShieldCheck className="h-4 w-4" />
                      <span>
                        {submitting
                          ? 'Preparing Checkout...'
                          : `Proceed to Pay ₹${sessionPriceInr.toLocaleString('en-IN')}`}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {activeTab === 'packages' && (
            <div className="mt-6 space-y-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Your Name *</label>
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Full name for GST invoice"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">Your Email *</label>
                  <input
                    type="email"
                    value={clientEmail}
                    onChange={(e) => setClientEmail(e.target.value)}
                    placeholder="you@example.in"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                  />
                </div>
              </div>

              {error && (
                <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                  {error}
                </p>
              )}

              <div className="grid gap-4 md:grid-cols-3">
                {packages.map((pkg) => (
                  <div
                    key={pkg.id}
                    className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5"
                  >
                    <div>
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <span>{pkg.sessionCount} Sessions</span>
                        <span>Valid {pkg.validityDays} days</span>
                      </div>
                      <h3 className="mt-2 text-base font-semibold text-slate-900">{pkg.name}</h3>
                      <p className="mt-2 font-mono text-2xl font-bold text-teal-800 tabular-nums">
                        ₹{pkg.totalPriceInr.toLocaleString('en-IN')}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                        ₹{pkg.perSessionRateInr.toLocaleString('en-IN')} per session
                      </p>
                      <p className="mt-3 text-xs leading-relaxed text-slate-600">
                        {pkg.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleBuyPackage(pkg)}
                      className="mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-800 disabled:opacity-60"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      <span>Purchase Package</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'waitlist' && (
            <form onSubmit={handleWaitlistSubmit} className="mt-6 space-y-4">
              {waitlistSaved ? (
                <div className="rounded-lg border border-teal-200 bg-teal-50 p-5 text-sm text-teal-900">
                  You have been added to {therapist.name}’s priority waitlist. We will notify you
                  automatically if a matching slot frees up.
                </div>
              ) : (
                <>
                  <p className="text-sm text-slate-600">
                    Can’t find a suitable slot? Join the waitlist and receive an automated alert
                    whenever a session opens.
                  </p>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <input
                      type="text"
                      required
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      placeholder="Full Name"
                      className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                    <input
                      type="email"
                      required
                      value={clientEmail}
                      onChange={(e) => setClientEmail(e.target.value)}
                      placeholder="Email Address"
                      className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={waitlistWindow}
                      onChange={(e) => setWaitlistWindow(e.target.value)}
                      placeholder="Preferred time window"
                      className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-teal-600 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="rounded-lg bg-teal-700 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                  >
                    Join Priority Waitlist
                  </button>
                </>
              )}
            </form>
          )}
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-xs text-slate-500">
        Powered by Unfazed · Built for Indian Mental Health Practitioners
      </footer>

      {checkoutState && (
        <RazorpayTestModal
          open={checkoutState.open}
          therapistName={therapist.name}
          order={checkoutState.order}
          payment={checkoutState.payment}
          testCheckoutProof={checkoutState.testCheckoutProof}
          onSuccess={handlePaymentSuccess}
          onClose={() => setCheckoutState(null)}
        />
      )}
    </div>
  );
}

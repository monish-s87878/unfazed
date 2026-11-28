import fs from 'node:fs';
import path from 'node:path';
import bcrypt from 'bcryptjs';
import { connectMongoDB, isMongoConnected } from '../config/db.ts';
import {
  AvailabilityModel,
  ChatMessageModel,
  ClientModel,
  ClientPackageModel,
  NotificationEventModel,
  PackageModel,
  PaymentModel,
  SessionModel,
  SessionNoteModel,
  TherapistModel,
  TierConfigModel,
  WaitlistModel,
} from '../models/index.ts';
import { DatabaseSchema } from '../types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'unfazed-db.json');

function daysFromNowIso(daysOffset: number, hourUtc: number, minuteUtc = 0): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + daysOffset);
  date.setUTCHours(hourUtc, minuteUtc, 0, 0);
  return date.toISOString();
}

function addMinutesIso(iso: string, minutes: number): string {
  return new Date(new Date(iso).getTime() + minutes * 60_000).toISOString();
}

function createInitialSeed(): DatabaseSchema {
  const therapistId = 'th_dr_sharma';
  const passwordHash = bcrypt.hashSync('Unfazed@2026', 10);
  const nowIso = new Date().toISOString();

  const tierConfigs: DatabaseSchema['tierConfigs'] = [
    {
      id: 'starter',
      name: 'Starter Practice',
      tagline: 'For newly independent therapists launching their branded link',
      monthlyPriceInr: 0,
      platformFeeBps: 300, // 3.0%
      maxActiveClients: 5,
      allowStructuredNotes: false,
      allowAdvancedAnalytics: false,
      allowWaitlistAutoNotify: false,
      highlights: [
        'Branded /:slug booking page',
        'Up to 5 active clients',
        'Freeform private & shared notes',
        'Test-mode Razorpay & GST invoices',
      ],
    },
    {
      id: 'growth',
      name: 'Growth Practice',
      tagline: 'For established solo practitioners scaling recurring packages',
      monthlyPriceInr: 1499,
      platformFeeBps: 200, // 2.0%
      maxActiveClients: 25,
      allowStructuredNotes: true,
      allowAdvancedAnalytics: true,
      allowWaitlistAutoNotify: false,
      highlights: [
        'Up to 25 active clients',
        'Structured SOAP & DAP clinical templates',
        'Revenue trend & no-show analytics pipelines',
        '3 / 6 / 12 session bundle tracking',
      ],
    },
    {
      id: 'practice_pro',
      name: 'Practice Pro',
      tagline: 'For full-caseload practices needing zero limits & automation',
      monthlyPriceInr: 2999,
      platformFeeBps: 100, // 1.0%
      maxActiveClients: null,
      allowStructuredNotes: true,
      allowAdvancedAnalytics: true,
      allowWaitlistAutoNotify: true,
      highlights: [
        'Unlimited active clients',
        'Structured SOAP & DAP clinical templates',
        'Full cohort analytics & package utilization',
        'Automated waitlist slot-freed notifications',
      ],
    },
  ];

  const therapists: DatabaseSchema['therapists'] = [
    {
      id: therapistId,
      email: 'dr.sharma@unfazed.in',
      passwordHash,
      name: 'Dr. Ananya Sharma',
      credentials: 'M.Phil Clinical Psychology (NIMHANS) · RCI Registered',
      slug: 'dr-sharma',
      practiceName: 'MindBridge Therapy Collective',
      bio: 'Trauma-informed CBT and ACT practitioner with 9+ years helping working professionals, founders, and young adults navigate anxiety, burnout, and life transitions in India.',
      city: 'Bengaluru, India',
      timezone: 'Asia/Kolkata',
      specializations: [
        'Anxiety & Panic',
        'Workplace Burnout',
        'CBT & ACT',
        'Relationship Dynamics',
        'Grief & Transitions',
      ],
      languages: ['English', 'Hindi', 'Kannada'],
      baseSessionRateInr: 1800,
      gstin: '29AABCU9603R1ZM',
      subscriptionTierId: 'growth',
      customIntakeFields: [
        {
          id: 'sleep_quality',
          label: 'Current sleep quality over the past 2 weeks',
          type: 'select',
          required: false,
          options: ['Restful (7+ hrs)', 'Interrupted', 'Difficulty falling asleep', 'Severe insomnia'],
        },
        {
          id: 'preferred_pacing',
          label: 'Anything specific you want us to prioritize in session one?',
          type: 'textarea',
          required: false,
        },
      ],
      createdAt: daysFromNowIso(-180, 6),
    },
  ];

  const availabilities: DatabaseSchema['availabilities'] = [
    {
      therapistId,
      timezone: 'Asia/Kolkata',
      bufferMinutes: 15,
      allowedDurations: [30, 45, 60, 90],
      weeklyTemplate: [
        { dayOfWeek: 0, enabled: false, startTime: '10:00', endTime: '14:00' },
        { dayOfWeek: 1, enabled: true, startTime: '09:30', endTime: '18:30' },
        { dayOfWeek: 2, enabled: true, startTime: '09:30', endTime: '18:30' },
        { dayOfWeek: 3, enabled: true, startTime: '10:00', endTime: '19:00' },
        { dayOfWeek: 4, enabled: true, startTime: '09:30', endTime: '18:30' },
        { dayOfWeek: 5, enabled: true, startTime: '09:30', endTime: '17:30' },
        { dayOfWeek: 6, enabled: true, startTime: '10:00', endTime: '14:00' },
      ],
      overrides: [
        {
          date: daysFromNowIso(4, 0).slice(0, 10),
          blocked: false,
          startTime: '11:00',
          endTime: '16:00',
          reason: 'Clinical supervision morning block',
        },
      ],
      updatedAt: nowIso,
    },
  ];

  const clients: DatabaseSchema['clients'] = [
    {
      id: 'cl_aarav',
      therapistId,
      name: 'Aarav Mehta',
      email: 'aarav.mehta@example.in',
      phone: '+91 98201 44120',
      timezone: 'Asia/Kolkata',
      status: 'active',
      tags: ['Burnout', 'Founder', '6-Session Pack'],
      intake: {
        age: '31',
        gender: 'Male',
        occupation: 'Product Lead',
        emergencyContact: 'Neha Mehta (+91 98201 44129)',
        presentingConcern: 'Persistent work-related hypervigilance, late-night rumination, and difficulty disconnecting on weekends.',
        previousTherapyHistory: '6 sessions of supportive counseling in 2023.',
        goals: 'Build sustainable work boundaries and reduce Sunday evening anxiety.',
        consentAccepted: true,
        consentTimestamp: daysFromNowIso(-45, 9),
      },
      createdAt: daysFromNowIso(-45, 8),
      lastSessionAt: daysFromNowIso(-3, 11),
    },
    {
      id: 'cl_priya',
      therapistId,
      name: 'Priya Nair',
      email: 'priya.nair@example.in',
      phone: '+91 98450 31892',
      timezone: 'Asia/Kolkata',
      status: 'active',
      tags: ['Anxiety', 'ACT', 'Weekly'],
      intake: {
        age: '27',
        gender: 'Female',
        occupation: 'UX Researcher',
        emergencyContact: 'Suresh Nair (+91 98450 31800)',
        presentingConcern: 'Social anxiety before stakeholder presentations and perfectionism paralysis.',
        previousTherapyHistory: 'First time in structured therapy.',
        goals: 'Speak calmly in reviews without physical panic symptoms.',
        consentAccepted: true,
        consentTimestamp: daysFromNowIso(-62, 7),
      },
      createdAt: daysFromNowIso(-62, 6),
      lastSessionAt: daysFromNowIso(-5, 10),
    },
    {
      id: 'cl_rohan',
      therapistId,
      name: 'Rohan Kulkarni',
      email: 'rohan.kulkarni@example.in',
      phone: '+91 97652 10944',
      timezone: 'Asia/Dubai',
      status: 'active',
      tags: ['Relocation', 'Cross-timezone'],
      intake: {
        age: '34',
        gender: 'Male',
        occupation: 'Senior Solutions Architect',
        emergencyContact: 'Aditi Kulkarni (+971 50 482 1190)',
        presentingConcern: 'Adjustment stress following relocation to Dubai and feeling isolated from family.',
        previousTherapyHistory: 'None',
        goals: 'Establish emotional grounding and structured weekly routines.',
        consentAccepted: true,
        consentTimestamp: daysFromNowIso(-28, 12),
      },
      createdAt: daysFromNowIso(-28, 11),
      lastSessionAt: daysFromNowIso(-7, 13),
    },
    {
      id: 'cl_sneha',
      therapistId,
      name: 'Sneha Iyer',
      email: 'sneha.iyer@example.in',
      phone: '+91 98804 77231',
      timezone: 'Asia/Kolkata',
      status: 'onboarding',
      tags: ['Grief', 'New Intake'],
      intake: {
        age: '29',
        gender: 'Female',
        occupation: 'Chartered Accountant',
        emergencyContact: 'Ramesh Iyer (+91 98804 77200)',
        presentingConcern: 'Navigating bereavement and sleep disruption after a family loss.',
        previousTherapyHistory: 'None',
        goals: 'Safe space to process grief without feeling overwhelmed at work.',
        consentAccepted: true,
        consentTimestamp: daysFromNowIso(-2, 6),
      },
      createdAt: daysFromNowIso(-2, 6),
      lastSessionAt: null,
    },
    {
      id: 'cl_kavya',
      therapistId,
      name: 'Kavya Menon',
      email: 'kavya.menon@example.in',
      phone: '+91 99001 55312',
      timezone: 'Europe/London',
      status: 'completed',
      tags: ['Graduated', 'CBT'],
      intake: {
        age: '26',
        gender: 'Female',
        occupation: 'Masters Student',
        emergencyContact: 'Meera Menon (+91 99001 55300)',
        presentingConcern: 'Academic impostor syndrome and thesis procrastination.',
        previousTherapyHistory: 'University counseling center (2022)',
        goals: 'Complete dissertation with healthy pacing.',
        consentAccepted: true,
        consentTimestamp: daysFromNowIso(-120, 9),
      },
      createdAt: daysFromNowIso(-120, 9),
      lastSessionAt: daysFromNowIso(-18, 14),
    },
  ];

  const packages: DatabaseSchema['packages'] = [
    {
      id: 'pkg_3',
      therapistId,
      name: 'Clarity Starter Pack',
      sessionCount: 3,
      totalPriceInr: 4950,
      perSessionRateInr: 1650,
      validityDays: 60,
      description: 'Three 60-minute sessions for short-term stabilization and cognitive mapping.',
      active: true,
    },
    {
      id: 'pkg_6',
      therapistId,
      name: 'Deep Continuity Pack',
      sessionCount: 6,
      totalPriceInr: 9300,
      perSessionRateInr: 1550,
      validityDays: 120,
      description: 'Six weekly or bi-weekly sessions with structured progress reviews.',
      active: true,
    },
    {
      id: 'pkg_12',
      therapistId,
      name: 'Long-Term Transformation',
      sessionCount: 12,
      totalPriceInr: 17400,
      perSessionRateInr: 1450,
      validityDays: 240,
      description: 'Twelve sessions designed for comprehensive CBT/ACT integration.',
      active: true,
    },
  ];

  const sessions: DatabaseSchema['sessions'] = [
    {
      id: 'ses_hist_1',
      therapistId,
      clientId: 'cl_kavya',
      startIso: daysFromNowIso(-95, 10, 0),
      endIso: daysFromNowIso(-95, 11, 0),
      durationMinutes: 60,
      status: 'completed',
      mode: 'video',
      meetingLink: 'https://meet.unfazed.in/room/ses-hist-1',
      amountInr: 1800,
      paymentId: 'pay_1',
      clientPackageId: null,
      clientTimezone: 'Europe/London',
      createdAt: daysFromNowIso(-98, 8),
    },
    {
      id: 'ses_hist_2',
      therapistId,
      clientId: 'cl_priya',
      startIso: daysFromNowIso(-60, 8, 30),
      endIso: daysFromNowIso(-60, 9, 30),
      durationMinutes: 60,
      status: 'completed',
      mode: 'video',
      meetingLink: 'https://meet.unfazed.in/room/ses-hist-2',
      amountInr: 1800,
      paymentId: 'pay_2',
      clientPackageId: null,
      clientTimezone: 'Asia/Kolkata',
      createdAt: daysFromNowIso(-63, 7),
    },
    {
      id: 'ses_hist_3',
      therapistId,
      clientId: 'cl_aarav',
      startIso: daysFromNowIso(-38, 11, 0),
      endIso: daysFromNowIso(-38, 12, 0),
      durationMinutes: 60,
      status: 'completed',
      mode: 'video',
      meetingLink: 'https://meet.unfazed.in/room/ses-hist-3',
      amountInr: 1550,
      paymentId: 'pay_3',
      clientPackageId: 'cpkg_aarav_6',
      clientTimezone: 'Asia/Kolkata',
      createdAt: daysFromNowIso(-40, 10),
    },
    {
      id: 'ses_hist_4',
      therapistId,
      clientId: 'cl_rohan',
      startIso: daysFromNowIso(-22, 12, 30),
      endIso: daysFromNowIso(-22, 13, 30),
      durationMinutes: 60,
      status: 'no_show',
      mode: 'video',
      meetingLink: 'https://meet.unfazed.in/room/ses-hist-4',
      amountInr: 1800,
      paymentId: 'pay_4',
      clientPackageId: null,
      clientTimezone: 'Asia/Dubai',
      createdAt: daysFromNowIso(-25, 9),
    },
    {
      id: 'ses_hist_5',
      therapistId,
      clientId: 'cl_aarav',
      startIso: daysFromNowIso(-3, 11, 0),
      endIso: daysFromNowIso(-3, 12, 0),
      durationMinutes: 60,
      status: 'completed',
      mode: 'video',
      meetingLink: 'https://meet.unfazed.in/room/ses-hist-5',
      amountInr: 1550,
      paymentId: 'pay_3',
      clientPackageId: 'cpkg_aarav_6',
      clientTimezone: 'Asia/Kolkata',
      createdAt: daysFromNowIso(-10, 9),
    },
    {
      id: 'ses_upcoming_1',
      therapistId,
      clientId: 'cl_aarav',
      startIso: daysFromNowIso(1, 5, 30), // 11:00 AM IST
      endIso: daysFromNowIso(1, 6, 30),
      durationMinutes: 60,
      status: 'confirmed',
      mode: 'video',
      meetingLink: 'https://meet.unfazed.in/room/ses-upcoming-1',
      amountInr: 1550,
      paymentId: 'pay_3',
      clientPackageId: 'cpkg_aarav_6',
      clientTimezone: 'Asia/Kolkata',
      createdAt: daysFromNowIso(-2, 11),
    },
    {
      id: 'ses_upcoming_2',
      therapistId,
      clientId: 'cl_priya',
      startIso: daysFromNowIso(1, 8, 30), // 2:00 PM IST
      endIso: daysFromNowIso(1, 9, 30),
      durationMinutes: 60,
      status: 'confirmed',
      mode: 'video',
      meetingLink: 'https://meet.unfazed.in/room/ses-upcoming-2',
      amountInr: 1800,
      paymentId: 'pay_5',
      clientPackageId: null,
      clientTimezone: 'Asia/Kolkata',
      createdAt: daysFromNowIso(-1, 14),
    },
    {
      id: 'ses_upcoming_3',
      therapistId,
      clientId: 'cl_sneha',
      startIso: daysFromNowIso(2, 6, 30), // 12:00 PM IST
      endIso: daysFromNowIso(2, 7, 30),
      durationMinutes: 60,
      status: 'confirmed',
      mode: 'video',
      meetingLink: 'https://meet.unfazed.in/room/ses-upcoming-3',
      amountInr: 1800,
      paymentId: 'pay_6',
      clientPackageId: null,
      clientTimezone: 'Asia/Kolkata',
      createdAt: daysFromNowIso(-1, 8),
    },
  ];

  const payments: DatabaseSchema['payments'] = [
    {
      id: 'pay_1',
      therapistId,
      clientId: 'cl_kavya',
      sessionId: 'ses_hist_1',
      packageId: null,
      orderId: 'order_unfazed_901',
      gatewayTransactionId: 'pay_RzpTest901',
      grossAmountInr: 1800,
      gstAmountInr: 275,
      platformFeeInr: 36,
      netAmountInr: 1764,
      currency: 'INR',
      status: 'captured',
      method: 'UPI (GPay)',
      invoiceNumber: 'INV-2026-0041',
      description: 'Individual Therapy Session (60 min)',
      createdAt: daysFromNowIso(-98, 8),
      capturedAt: daysFromNowIso(-98, 8),
    },
    {
      id: 'pay_2',
      therapistId,
      clientId: 'cl_priya',
      sessionId: 'ses_hist_2',
      packageId: null,
      orderId: 'order_unfazed_902',
      gatewayTransactionId: 'pay_RzpTest902',
      grossAmountInr: 1800,
      gstAmountInr: 275,
      platformFeeInr: 36,
      netAmountInr: 1764,
      currency: 'INR',
      status: 'captured',
      method: 'Card (HDFC)',
      invoiceNumber: 'INV-2026-0058',
      description: 'Individual Therapy Session (60 min)',
      createdAt: daysFromNowIso(-63, 7),
      capturedAt: daysFromNowIso(-63, 7),
    },
    {
      id: 'pay_3',
      therapistId,
      clientId: 'cl_aarav',
      sessionId: null,
      packageId: 'pkg_6',
      orderId: 'order_unfazed_903',
      gatewayTransactionId: 'pay_RzpTest903',
      grossAmountInr: 9300,
      gstAmountInr: 1419,
      platformFeeInr: 186,
      netAmountInr: 9114,
      currency: 'INR',
      status: 'captured',
      method: 'UPI (PhonePe)',
      invoiceNumber: 'INV-2026-0074',
      description: 'Deep Continuity Pack (6 Sessions)',
      createdAt: daysFromNowIso(-40, 10),
      capturedAt: daysFromNowIso(-40, 10),
    },
    {
      id: 'pay_4',
      therapistId,
      clientId: 'cl_rohan',
      sessionId: 'ses_hist_4',
      packageId: null,
      orderId: 'order_unfazed_904',
      gatewayTransactionId: 'pay_RzpTest904',
      grossAmountInr: 1800,
      gstAmountInr: 275,
      platformFeeInr: 36,
      netAmountInr: 1764,
      currency: 'INR',
      status: 'captured',
      method: 'Card (International)',
      invoiceNumber: 'INV-2026-0082',
      description: 'Individual Therapy Session (60 min)',
      createdAt: daysFromNowIso(-25, 9),
      capturedAt: daysFromNowIso(-25, 9),
    },
    {
      id: 'pay_5',
      therapistId,
      clientId: 'cl_priya',
      sessionId: 'ses_upcoming_2',
      packageId: null,
      orderId: 'order_unfazed_905',
      gatewayTransactionId: 'pay_RzpTest905',
      grossAmountInr: 1800,
      gstAmountInr: 275,
      platformFeeInr: 36,
      netAmountInr: 1764,
      currency: 'INR',
      status: 'captured',
      method: 'UPI (BHIM)',
      invoiceNumber: 'INV-2026-0091',
      description: 'Individual Therapy Session (60 min)',
      createdAt: daysFromNowIso(-1, 14),
      capturedAt: daysFromNowIso(-1, 14),
    },
    {
      id: 'pay_6',
      therapistId,
      clientId: 'cl_sneha',
      sessionId: 'ses_upcoming_3',
      packageId: null,
      orderId: 'order_unfazed_906',
      gatewayTransactionId: 'pay_RzpTest906',
      grossAmountInr: 1800,
      gstAmountInr: 275,
      platformFeeInr: 36,
      netAmountInr: 1764,
      currency: 'INR',
      status: 'captured',
      method: 'UPI (GPay)',
      invoiceNumber: 'INV-2026-0094',
      description: 'Initial Intake & Therapy Session (60 min)',
      createdAt: daysFromNowIso(-1, 8),
      capturedAt: daysFromNowIso(-1, 8),
    },
  ];

  const clientPackages: DatabaseSchema['clientPackages'] = [
    {
      id: 'cpkg_aarav_6',
      therapistId,
      clientId: 'cl_aarav',
      packageId: 'pkg_6',
      packageName: 'Deep Continuity Pack',
      totalSessions: 6,
      remainingSessions: 3,
      purchasedAt: daysFromNowIso(-40, 10),
      expiresAt: daysFromNowIso(80, 10),
      paymentId: 'pay_3',
    },
  ];

  const notes: DatabaseSchema['notes'] = [
    {
      id: 'note_1',
      therapistId,
      clientId: 'cl_aarav',
      sessionId: 'ses_hist_5',
      title: 'Session 3 — Burnout Boundary Mapping (SOAP)',
      type: 'private',
      format: 'soap',
      body: 'Client reported improved evening shutdown ritual 3/5 days. Still checks Slack before sleep when sprint deadlines approach.',
      structuredData: {
        subjective: 'Client feels less reactive during morning standups; reports lingering guilt when logging off at 7:00 PM.',
        objective: 'Affect calmer, upright posture, coherent pacing. Completed thought record worksheet from prior session.',
        assessment: 'Core schema around hyper-responsibility showing early cognitive flexibility; mild anticipatory anxiety persists.',
        plan: 'Introduce 15-minute worry-containment window at 6:30 PM; review values compass next session.',
      },
      createdAt: daysFromNowIso(-3, 12),
      updatedAt: daysFromNowIso(-3, 12),
    },
    {
      id: 'note_2',
      therapistId,
      clientId: 'cl_aarav',
      sessionId: 'ses_hist_5',
      title: 'Post-Session Reflection & Evening Shutdown Anchor',
      type: 'shared',
      format: 'freeform',
      body: 'Great progress building your 7:00 PM shutdown anchor this week.\n\nPractice for the next 7 days:\n- Write tomorrow’s top 2 priorities on paper before closing your laptop.\n- Use a 5-minute sensory transition walk before dinner.\n- Notice self-critical thoughts as "mind noise" rather than urgent directives.',
      createdAt: daysFromNowIso(-3, 12, 15),
      updatedAt: daysFromNowIso(-3, 12, 15),
    },
    {
      id: 'note_3',
      therapistId,
      clientId: 'cl_priya',
      sessionId: 'ses_hist_2',
      title: 'ACT Defusion Practice — Presentation Prep',
      type: 'shared',
      format: 'freeform',
      body: 'Key takeaway from today: anxiety before presenting is energy, not evidence of incompetence.\n\nBefore Thursday’s design review:\n- Run the 4-7-8 breathing cycle twice.\n- Anchor to your curiosity goal ("I want to learn what stakeholders need") instead of perfection.',
      createdAt: daysFromNowIso(-5, 11),
      updatedAt: daysFromNowIso(-5, 11),
    },
    {
      id: 'note_4',
      therapistId,
      clientId: 'cl_priya',
      sessionId: 'ses_hist_2',
      title: 'Private Clinical Observation — Somatic Triggers',
      type: 'private',
      format: 'dap',
      body: 'Observed rapid speech cadence when discussing manager feedback.',
      structuredData: {
        data: 'Client described tightness in chest 30 mins prior to weekly sync; engaged in defusion metaphor.',
        assessment: 'Strong insight; responds rapidly to somatic grounding cues.',
        plan: 'Continue graded exposure hierarchy around unscripted Q&A.',
      },
      createdAt: daysFromNowIso(-5, 11, 10),
      updatedAt: daysFromNowIso(-5, 11, 10),
    },
  ];

  const waitlist: DatabaseSchema['waitlist'] = [
    {
      id: 'wl_1',
      therapistId,
      clientName: 'Ishaan Verma',
      clientEmail: 'ishaan.verma@example.in',
      clientPhone: '+91 98111 23490',
      preferredDuration: 60,
      preferredWindow: 'Weekday mornings (10 AM - 12 PM IST)',
      notified: false,
      createdAt: daysFromNowIso(-1, 9),
    },
  ];

  const messages: DatabaseSchema['messages'] = [
    {
      id: 'msg_1',
      therapistId,
      clientId: 'cl_aarav',
      senderRole: 'client',
      senderName: 'Aarav Mehta',
      text: 'Hi Dr. Sharma, I tried the written shutdown list for the past three evenings and my sleep latency definitely improved.',
      read: true,
      createdAt: daysFromNowIso(-1, 15, 10),
    },
    {
      id: 'msg_2',
      therapistId,
      clientId: 'cl_aarav',
      senderRole: 'therapist',
      senderName: 'Dr. Ananya Sharma',
      text: 'Glad to hear that, Aarav! Keep noting what felt easiest so we can reinforce it during tomorrow’s session.',
      read: true,
      createdAt: daysFromNowIso(-1, 15, 25),
    },
    {
      id: 'msg_3',
      therapistId,
      clientId: 'cl_priya',
      senderRole: 'client',
      senderName: 'Priya Nair',
      text: 'Sharing an update — the stakeholder presentation went smoothly. Looking forward to unpacking it tomorrow.',
      read: false,
      createdAt: daysFromNowIso(0, 4, 20),
    },
  ];

  const notifications: DatabaseSchema['notifications'] = [
    {
      id: 'notif_1',
      therapistId,
      clientId: 'cl_sneha',
      eventType: 'booking_confirmed',
      channel: 'whatsapp',
      recipient: '+91 98804 77231',
      subject: 'Session Confirmed with Dr. Ananya Sharma',
      message: 'Hi Sneha, your 60-min session is confirmed. Join link ready in your Client Portal.',
      status: 'dispatched',
      createdAt: daysFromNowIso(-1, 8, 5),
    },
    {
      id: 'notif_2',
      therapistId,
      clientId: 'cl_aarav',
      eventType: 'reminder_24h',
      channel: 'email',
      recipient: 'aarav.mehta@example.in',
      subject: '24-Hour Reminder: Therapy Session Tomorrow',
      message: 'Reminder for your upcoming 60-min session with Dr. Ananya Sharma at 11:00 AM IST.',
      status: 'dispatched',
      createdAt: daysFromNowIso(0, 5, 30),
    },
    {
      id: 'notif_3',
      therapistId,
      clientId: 'cl_priya',
      eventType: 'payment_captured',
      channel: 'email',
      recipient: 'priya.nair@example.in',
      subject: 'GST Invoice INV-2026-0091 Generated',
      message: 'Payment of ₹1,800 received via UPI (BHIM). Your GST invoice is ready to download.',
      status: 'dispatched',
      createdAt: daysFromNowIso(-1, 14, 1),
    },
  ];

  return {
    tierConfigs,
    therapists,
    availabilities,
    clients,
    sessions,
    notes,
    packages,
    clientPackages,
    payments,
    waitlist,
    messages,
    notifications,
  };
}

async function syncCollection<T extends Record<string, unknown>>(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  model: any,
  items: T[],
  keyField: keyof T
): Promise<void> {
  const keys = items.map((item) => item[keyField]);
  if (items.length > 0) {
    await model.bulkWrite(
      items.map((item) => ({
        replaceOne: {
          filter: { [keyField]: item[keyField] },
          replacement: item,
          upsert: true,
        },
      })),
      { ordered: false }
    );
  }
  await model.deleteMany({ [keyField]: { $nin: keys } });
}

class LocalStore {
  private data: DatabaseSchema;
  private writeChain: Promise<void> = Promise.resolve();
  private initialized = false;

  constructor() {
    this.data = this.loadOrSeedLocal();
  }

  public async init(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    try {
      const mongoReady = await connectMongoDB();
      if (!mongoReady) return;

      const [
        tierConfigs,
        therapists,
        availabilities,
        clients,
        sessions,
        notes,
        packages,
        clientPackages,
        payments,
        waitlist,
        messages,
        notifications,
      ] = await Promise.all([
        TierConfigModel.find().select('-_id').lean(),
        TherapistModel.find().select('-_id').lean(),
        AvailabilityModel.find().select('-_id').lean(),
        ClientModel.find().select('-_id').lean(),
        SessionModel.find().select('-_id').lean(),
        SessionNoteModel.find().select('-_id').lean(),
        PackageModel.find().select('-_id').lean(),
        ClientPackageModel.find().select('-_id').lean(),
        PaymentModel.find().select('-_id').lean(),
        WaitlistModel.find().select('-_id').lean(),
        ChatMessageModel.find().select('-_id').lean(),
        NotificationEventModel.find().select('-_id').lean(),
      ]);

      if (therapists.length === 0 || tierConfigs.length === 0) {
        const seeded = createInitialSeed();
        this.data = seeded;
        await this.persistToMongo(seeded);
      } else {
        this.data = {
          tierConfigs: tierConfigs as unknown as DatabaseSchema['tierConfigs'],
          therapists: therapists as unknown as DatabaseSchema['therapists'],
          availabilities: availabilities as unknown as DatabaseSchema['availabilities'],
          clients: clients as unknown as DatabaseSchema['clients'],
          sessions: sessions as unknown as DatabaseSchema['sessions'],
          notes: notes as unknown as DatabaseSchema['notes'],
          packages: packages as unknown as DatabaseSchema['packages'],
          clientPackages: clientPackages as unknown as DatabaseSchema['clientPackages'],
          payments: payments as unknown as DatabaseSchema['payments'],
          waitlist: waitlist as unknown as DatabaseSchema['waitlist'],
          messages: messages as unknown as DatabaseSchema['messages'],
          notifications: notifications as unknown as DatabaseSchema['notifications'],
        };
      }
    } catch (error) {
      console.error('MongoDB initialization failed, falling back to local datastore:', error);
    }
  }

  private loadOrSeedLocal(): DatabaseSchema {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as DatabaseSchema;
        if (parsed && Array.isArray(parsed.therapists) && Array.isArray(parsed.tierConfigs)) {
          return parsed;
        }
      }
    } catch (error) {
      console.error('Failed to read existing datastore, recreating seed:', error);
    }

    const seeded = createInitialSeed();
    this.persistLocalSync(seeded);
    return seeded;
  }

  private persistLocalSync(snapshot: DatabaseSchema): void {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tempFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tempFile, JSON.stringify(snapshot, null, 2), 'utf-8');
    fs.renameSync(tempFile, DB_FILE);
  }

  private async persistToMongo(snapshot: DatabaseSchema): Promise<void> {
    if (!isMongoConnected()) return;
    await Promise.all([
      syncCollection(TierConfigModel, snapshot.tierConfigs as unknown as Record<string, unknown>[], 'id'),
      syncCollection(TherapistModel, snapshot.therapists as unknown as Record<string, unknown>[], 'id'),
      syncCollection(
        AvailabilityModel,
        snapshot.availabilities as unknown as Record<string, unknown>[],
        'therapistId'
      ),
      syncCollection(ClientModel, snapshot.clients as unknown as Record<string, unknown>[], 'id'),
      syncCollection(SessionModel, snapshot.sessions as unknown as Record<string, unknown>[], 'id'),
      syncCollection(SessionNoteModel, snapshot.notes as unknown as Record<string, unknown>[], 'id'),
      syncCollection(PackageModel, snapshot.packages as unknown as Record<string, unknown>[], 'id'),
      syncCollection(
        ClientPackageModel,
        snapshot.clientPackages as unknown as Record<string, unknown>[],
        'id'
      ),
      syncCollection(PaymentModel, snapshot.payments as unknown as Record<string, unknown>[], 'id'),
      syncCollection(WaitlistModel, snapshot.waitlist as unknown as Record<string, unknown>[], 'id'),
      syncCollection(ChatMessageModel, snapshot.messages as unknown as Record<string, unknown>[], 'id'),
      syncCollection(
        NotificationEventModel,
        snapshot.notifications as unknown as Record<string, unknown>[],
        'id'
      ),
    ]);
  }

  public getState(): DatabaseSchema {
    return this.data;
  }

  public async mutate<T>(updater: (db: DatabaseSchema) => T): Promise<T> {
    const result = updater(this.data);
    this.writeChain = this.writeChain.then(async () => {
      if (isMongoConnected()) {
        await this.persistToMongo(this.data);
      } else {
        this.persistLocalSync(this.data);
      }
    });
    await this.writeChain;
    return result;
  }

  public async resetDemoSeed(): Promise<void> {
    const fresh = createInitialSeed();
    this.data = fresh;
    this.writeChain = this.writeChain.then(async () => {
      if (isMongoConnected()) {
        await this.persistToMongo(this.data);
      } else {
        this.persistLocalSync(this.data);
      }
    });
    await this.writeChain;
  }
}

export const dbStore = new LocalStore();

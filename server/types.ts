export type SubscriptionTierId = 'starter' | 'growth' | 'practice_pro';

export type FeatureKey =
  | 'active_client_cap'
  | 'structured_notes'
  | 'advanced_analytics'
  | 'waitlist_auto_notify';

export interface SubscriptionTierConfig {
  id: SubscriptionTierId;
  name: string;
  tagline: string;
  monthlyPriceInr: number;
  platformFeeBps: number; // e.g., 250 = 2.5%
  maxActiveClients: number | null; // null = unlimited
  allowStructuredNotes: boolean;
  allowAdvancedAnalytics: boolean;
  allowWaitlistAutoNotify: boolean;
  highlights: string[];
}

export interface IntakeFieldConfig {
  id: string;
  label: string;
  type: 'text' | 'textarea' | 'select';
  required: boolean;
  options?: string[];
}

export interface Therapist {
  id: string;
  email: string;
  passwordHash: string;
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
  gstin: string;
  subscriptionTierId: SubscriptionTierId;
  customIntakeFields: IntakeFieldConfig[];
  createdAt: string;
}

export interface WeeklyDaySchedule {
  dayOfWeek: number; // 0 = Sunday ... 6 = Saturday
  enabled: boolean;
  startTime: string; // "09:00"
  endTime: string;   // "18:00"
}

export interface DateOverride {
  date: string; // "YYYY-MM-DD"
  blocked: boolean;
  startTime?: string;
  endTime?: string;
  reason?: string;
}

export interface Availability {
  therapistId: string;
  timezone: string;
  bufferMinutes: number;
  allowedDurations: number[]; // [30, 45, 60, 90]
  weeklyTemplate: WeeklyDaySchedule[];
  overrides: DateOverride[];
  updatedAt: string;
}

export interface IntakeSubmission {
  age?: string;
  gender?: string;
  occupation?: string;
  emergencyContact?: string;
  presentingConcern: string;
  previousTherapyHistory?: string;
  goals?: string;
  customResponses?: Record<string, string>;
  consentAccepted: boolean;
  consentTimestamp: string;
  consentIp?: string;
}

export type ClientStatus = 'active' | 'onboarding' | 'paused' | 'completed';

export interface Client {
  id: string;
  therapistId: string;
  name: string;
  email: string;
  phone: string;
  timezone: string;
  status: ClientStatus;
  tags: string[];
  intake: IntakeSubmission | null;
  createdAt: string;
  lastSessionAt: string | null;
}

export type SessionStatus = 'confirmed' | 'completed' | 'cancelled' | 'no_show';

export interface Session {
  id: string;
  therapistId: string;
  clientId: string;
  startIso: string; // UTC ISO timestamp
  endIso: string;   // UTC ISO timestamp
  durationMinutes: number;
  status: SessionStatus;
  mode: 'video' | 'in_person';
  meetingLink: string;
  amountInr: number;
  paymentId: string | null;
  clientPackageId: string | null;
  clientTimezone: string;
  createdAt: string;
}

export type NoteVisibility = 'private' | 'shared';
export type NoteFormat = 'freeform' | 'soap' | 'dap';

export interface SoapContent {
  subjective: string;
  objective: string;
  assessment: string;
  plan: string;
}

export interface DapContent {
  data: string;
  assessment: string;
  plan: string;
}

export interface SessionNote {
  id: string;
  therapistId: string;
  clientId: string;
  sessionId: string | null;
  title: string;
  type: NoteVisibility;
  format: NoteFormat;
  body: string;
  structuredData?: SoapContent | DapContent;
  createdAt: string;
  updatedAt: string;
}

export interface Package {
  id: string;
  therapistId: string;
  name: string;
  sessionCount: 3 | 6 | 12;
  totalPriceInr: number;
  perSessionRateInr: number;
  validityDays: number;
  description: string;
  active: boolean;
}

export interface ClientPackage {
  id: string;
  therapistId: string;
  clientId: string;
  packageId: string;
  packageName: string;
  totalSessions: number;
  remainingSessions: number;
  purchasedAt: string;
  expiresAt: string;
  paymentId: string;
}

export type PaymentStatus = 'created' | 'captured' | 'failed';

export interface Payment {
  id: string;
  therapistId: string;
  clientId: string;
  sessionId: string | null;
  packageId: string | null;
  orderId: string;
  gatewayTransactionId: string | null;
  grossAmountInr: number;
  gstAmountInr: number;
  platformFeeInr: number;
  netAmountInr: number;
  currency: 'INR';
  status: PaymentStatus;
  method: string;
  invoiceNumber: string;
  description: string;
  createdAt: string;
  capturedAt: string | null;
}

export interface WaitlistEntry {
  id: string;
  therapistId: string;
  clientName: string;
  clientEmail: string;
  clientPhone: string;
  preferredDuration: number;
  preferredWindow: string;
  notified: boolean;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  therapistId: string;
  clientId: string;
  senderRole: 'therapist' | 'client';
  senderName: string;
  text: string;
  read: boolean;
  createdAt: string;
}

export interface NotificationEvent {
  id: string;
  therapistId: string;
  clientId: string | null;
  eventType:
    | 'booking_confirmed'
    | 'payment_captured'
    | 'reminder_24h'
    | 'post_session_followup'
    | 'waitlist_slot_freed'
    | 'intake_submitted';
  channel: 'whatsapp' | 'email';
  recipient: string;
  subject: string;
  message: string;
  status: 'queued' | 'dispatched';
  createdAt: string;
}

export interface DatabaseSchema {
  tierConfigs: SubscriptionTierConfig[];
  therapists: Therapist[];
  availabilities: Availability[];
  clients: Client[];
  sessions: Session[];
  notes: SessionNote[];
  packages: Package[];
  clientPackages: ClientPackage[];
  payments: Payment[];
  waitlist: WaitlistEntry[];
  messages: ChatMessage[];
  notifications: NotificationEvent[];
}

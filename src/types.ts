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
  platformFeeBps: number;
  maxActiveClients: number | null;
  allowStructuredNotes: boolean;
  allowAdvancedAnalytics: boolean;
  allowWaitlistAutoNotify: boolean;
  highlights: string[];
}

export interface EntitlementDecision {
  allowed: boolean;
  featureKey: FeatureKey;
  currentTierId: SubscriptionTierId;
  currentTierName: string;
  reason?: string;
  limit?: number | null;
  currentUsage?: number;
  recommendedTierId?: SubscriptionTierId;
  recommendedTierName?: string;
  recommendedPriceInr?: number;
}

export interface ResolvedEntitlements {
  tier: SubscriptionTierConfig;
  usage: {
    activeClients: number;
  };
  capabilities: Record<FeatureKey, EntitlementDecision>;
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
  dayOfWeek: number;
  enabled: boolean;
  startTime: string;
  endTime: string;
}

export interface DateOverride {
  date: string;
  blocked: boolean;
  startTime?: string;
  endTime?: string;
  reason?: string;
}

export interface Availability {
  therapistId: string;
  timezone: string;
  bufferMinutes: number;
  allowedDurations: number[];
  weeklyTemplate: WeeklyDaySchedule[];
  overrides: DateOverride[];
  updatedAt: string;
}

export interface AvailableSlot {
  startIso: string;
  endIso: string;
  durationMinutes: number;
  therapistLocalLabel: string;
  clientLocalLabel: string;
  dateKeyClient: string;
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
}

export interface Client {
  id: string;
  therapistId: string;
  name: string;
  email: string;
  phone: string;
  timezone: string;
  status: 'active' | 'onboarding' | 'paused' | 'completed';
  tags: string[];
  intake: IntakeSubmission | null;
  createdAt: string;
  lastSessionAt: string | null;
  sessionCount?: number;
  totalSpentInr?: number;
  remainingPackageSessions?: number;
}

export interface Session {
  id: string;
  therapistId: string;
  clientId: string;
  clientName?: string;
  clientEmail?: string;
  startIso: string;
  endIso: string;
  durationMinutes: number;
  status: 'confirmed' | 'completed' | 'cancelled' | 'no_show';
  mode: 'video' | 'in_person';
  meetingLink: string;
  amountInr: number;
  paymentId: string | null;
  clientPackageId: string | null;
  clientTimezone: string;
  createdAt: string;
}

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
  therapistId?: string;
  clientId?: string;
  clientName?: string;
  sessionId?: string | null;
  title: string;
  type: 'private' | 'shared';
  format: 'freeform' | 'soap' | 'dap';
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
  clientName?: string;
  packageId: string;
  packageName: string;
  totalSessions: number;
  remainingSessions: number;
  purchasedAt: string;
  expiresAt: string;
  paymentId: string;
}

export interface Payment {
  id: string;
  therapistId: string;
  clientId: string;
  clientName?: string;
  clientEmail?: string;
  sessionId: string | null;
  packageId: string | null;
  orderId: string;
  gatewayTransactionId: string | null;
  grossAmountInr: number;
  gstAmountInr: number;
  platformFeeInr: number;
  netAmountInr: number;
  currency: 'INR';
  status: 'created' | 'captured' | 'failed';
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

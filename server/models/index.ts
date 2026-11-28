import mongoose, { Schema } from 'mongoose';

const SubscriptionTierConfigSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    name: String,
    tagline: String,
    monthlyPriceInr: Number,
    platformFeeBps: Number,
    maxActiveClients: { type: Number, default: null },
    allowStructuredNotes: Boolean,
    allowAdvancedAnalytics: Boolean,
    allowWaitlistAutoNotify: Boolean,
    highlights: [String],
  },
  { versionKey: false }
);

const TherapistSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    email: { type: String, required: true, unique: true },
    passwordHash: String,
    name: String,
    credentials: String,
    slug: { type: String, required: true, unique: true },
    practiceName: String,
    bio: String,
    city: String,
    timezone: String,
    specializations: [String],
    languages: [String],
    baseSessionRateInr: Number,
    gstin: String,
    subscriptionTierId: String,
    customIntakeFields: [Schema.Types.Mixed],
    createdAt: String,
  },
  { versionKey: false }
);

const AvailabilitySchema = new Schema(
  {
    therapistId: { type: String, required: true, unique: true },
    timezone: String,
    bufferMinutes: Number,
    allowedDurations: [Number],
    weeklyTemplate: [Schema.Types.Mixed],
    overrides: [Schema.Types.Mixed],
    updatedAt: String,
  },
  { versionKey: false }
);

const ClientSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    therapistId: { type: String, required: true, index: true },
    name: String,
    email: String,
    phone: String,
    timezone: String,
    status: String,
    tags: [String],
    intake: Schema.Types.Mixed,
    createdAt: String,
    lastSessionAt: { type: String, default: null },
  },
  { versionKey: false }
);

const SessionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    therapistId: { type: String, required: true, index: true },
    clientId: { type: String, required: true, index: true },
    startIso: String,
    endIso: String,
    durationMinutes: Number,
    status: String,
    mode: String,
    meetingLink: String,
    amountInr: Number,
    paymentId: { type: String, default: null },
    clientPackageId: { type: String, default: null },
    clientTimezone: String,
    createdAt: String,
  },
  { versionKey: false }
);

const SessionNoteSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    therapistId: { type: String, required: true, index: true },
    clientId: { type: String, required: true, index: true },
    sessionId: { type: String, default: null },
    title: String,
    type: String,
    format: String,
    body: String,
    structuredData: Schema.Types.Mixed,
    createdAt: String,
    updatedAt: String,
  },
  { versionKey: false }
);

const PackageSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    therapistId: { type: String, required: true, index: true },
    name: String,
    sessionCount: Number,
    totalPriceInr: Number,
    perSessionRateInr: Number,
    validityDays: Number,
    description: String,
    active: Boolean,
  },
  { versionKey: false }
);

const ClientPackageSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    therapistId: { type: String, required: true, index: true },
    clientId: { type: String, required: true, index: true },
    packageId: String,
    packageName: String,
    totalSessions: Number,
    remainingSessions: Number,
    purchasedAt: String,
    expiresAt: String,
    paymentId: String,
  },
  { versionKey: false }
);

const PaymentSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    therapistId: { type: String, required: true, index: true },
    clientId: { type: String, required: true, index: true },
    sessionId: { type: String, default: null },
    packageId: { type: String, default: null },
    orderId: String,
    gatewayTransactionId: { type: String, default: null },
    grossAmountInr: Number,
    gstAmountInr: Number,
    platformFeeInr: Number,
    netAmountInr: Number,
    currency: String,
    status: String,
    method: String,
    invoiceNumber: String,
    description: String,
    createdAt: String,
    capturedAt: { type: String, default: null },
  },
  { versionKey: false }
);

const WaitlistEntrySchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    therapistId: { type: String, required: true, index: true },
    clientName: String,
    clientEmail: String,
    clientPhone: String,
    preferredDuration: Number,
    preferredWindow: String,
    notified: Boolean,
    createdAt: String,
  },
  { versionKey: false }
);

const ChatMessageSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    therapistId: { type: String, required: true, index: true },
    clientId: { type: String, required: true, index: true },
    senderRole: String,
    senderName: String,
    text: String,
    read: Boolean,
    createdAt: String,
  },
  { versionKey: false }
);

const NotificationEventSchema = new Schema(
  {
    id: { type: String, required: true, unique: true },
    therapistId: { type: String, required: true, index: true },
    clientId: { type: String, default: null },
    eventType: String,
    channel: String,
    recipient: String,
    subject: String,
    message: String,
    status: String,
    createdAt: String,
  },
  { versionKey: false }
);

export const TierConfigModel =
  mongoose.models.SubscriptionTierConfig ||
  mongoose.model('SubscriptionTierConfig', SubscriptionTierConfigSchema);
export const TherapistModel =
  mongoose.models.Therapist || mongoose.model('Therapist', TherapistSchema);
export const AvailabilityModel =
  mongoose.models.Availability || mongoose.model('Availability', AvailabilitySchema);
export const ClientModel =
  mongoose.models.Client || mongoose.model('Client', ClientSchema);
export const SessionModel =
  mongoose.models.Session || mongoose.model('Session', SessionSchema);
export const SessionNoteModel =
  mongoose.models.SessionNote || mongoose.model('SessionNote', SessionNoteSchema);
export const PackageModel =
  mongoose.models.Package || mongoose.model('Package', PackageSchema);
export const ClientPackageModel =
  mongoose.models.ClientPackage || mongoose.model('ClientPackage', ClientPackageSchema);
export const PaymentModel =
  mongoose.models.Payment || mongoose.model('Payment', PaymentSchema);
export const WaitlistModel =
  mongoose.models.WaitlistEntry || mongoose.model('WaitlistEntry', WaitlistEntrySchema);
export const ChatMessageModel =
  mongoose.models.ChatMessage || mongoose.model('ChatMessage', ChatMessageSchema);
export const NotificationEventModel =
  mongoose.models.NotificationEvent ||
  mongoose.model('NotificationEvent', NotificationEventSchema);

import crypto from 'node:crypto';
import type { Server as SocketIOServer } from 'socket.io';
import { dbStore } from '../db/store.ts';
import { NotificationEvent } from '../types.ts';

let ioRef: SocketIOServer | null = null;

export function bindNotificationSocket(io: SocketIOServer): void {
  ioRef = io;
}

export interface EmitDomainEventInput {
  therapistId: string;
  clientId: string | null;
  eventType: NotificationEvent['eventType'];
  channel: NotificationEvent['channel'];
  recipient: string;
  subject: string;
  message: string;
}

export const NotificationService = {
  async dispatch(input: EmitDomainEventInput): Promise<NotificationEvent> {
    const event: NotificationEvent = {
      id: `notif_${crypto.randomBytes(5).toString('hex')}`,
      therapistId: input.therapistId,
      clientId: input.clientId,
      eventType: input.eventType,
      channel: input.channel,
      recipient: input.recipient,
      subject: input.subject,
      message: input.message,
      status: 'dispatched',
      createdAt: new Date().toISOString(),
    };

    await dbStore.mutate((db) => {
      db.notifications.unshift(event);
      if (db.notifications.length > 100) {
        db.notifications = db.notifications.slice(0, 100);
      }
    });

    if (ioRef) {
      ioRef.to(`therapist:${input.therapistId}`).emit('notification:new', event);
    }

    return event;
  },

  async emitBookingConfirmed(params: {
    therapistId: string;
    therapistName: string;
    clientId: string;
    clientName: string;
    clientEmail: string;
    clientPhone: string;
    startIso: string;
    durationMinutes: number;
  }): Promise<void> {
    const formattedDate = new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata',
    }).format(new Date(params.startIso));

    await this.dispatch({
      therapistId: params.therapistId,
      clientId: params.clientId,
      eventType: 'booking_confirmed',
      channel: 'whatsapp',
      recipient: params.clientPhone || params.clientEmail,
      subject: `Session Confirmed with ${params.therapistName}`,
      message: `Hi ${params.clientName}, your ${params.durationMinutes}-min session with ${params.therapistName} on ${formattedDate} IST is confirmed.`,
    });

    await this.dispatch({
      therapistId: params.therapistId,
      clientId: params.clientId,
      eventType: 'reminder_24h',
      channel: 'email',
      recipient: params.clientEmail,
      subject: `24-Hour Reminder Scheduled (${formattedDate} IST)`,
      message: `Automated 24-hour pre-session reminder queued for ${params.clientName} prior to ${formattedDate} IST.`,
    });
  },

  async emitPaymentCaptured(params: {
    therapistId: string;
    clientId: string;
    clientName: string;
    clientEmail: string;
    amountInr: number;
    invoiceNumber: string;
    method: string;
  }): Promise<void> {
    await this.dispatch({
      therapistId: params.therapistId,
      clientId: params.clientId,
      eventType: 'payment_captured',
      channel: 'email',
      recipient: params.clientEmail,
      subject: `GST Invoice ${params.invoiceNumber} Ready`,
      message: `Payment of ₹${params.amountInr.toLocaleString('en-IN')} captured via ${params.method} for ${params.clientName}. GST invoice ${params.invoiceNumber} generated.`,
    });
  },

  async emitSessionFollowup(params: {
    therapistId: string;
    clientId: string;
    clientName: string;
    clientEmail: string;
  }): Promise<void> {
    await this.dispatch({
      therapistId: params.therapistId,
      clientId: params.clientId,
      eventType: 'post_session_followup',
      channel: 'email',
      recipient: params.clientEmail,
      subject: 'Post-Session Reflection & Shared Notes',
      message: `Hi ${params.clientName}, thank you for today’s session. Any shared takeaways are available in your Client Portal.`,
    });
  },

  async emitWaitlistSlotFreed(params: {
    therapistId: string;
    therapistName: string;
    recipientName: string;
    recipientEmail: string;
    freedIso: string;
  }): Promise<void> {
    const formattedDate = new Intl.DateTimeFormat('en-IN', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Asia/Kolkata',
    }).format(new Date(params.freedIso));

    await this.dispatch({
      therapistId: params.therapistId,
      clientId: null,
      eventType: 'waitlist_slot_freed',
      channel: 'whatsapp',
      recipient: params.recipientEmail,
      subject: `Waitlist Alert: Slot Opened with ${params.therapistName}`,
      message: `Hi ${params.recipientName}, a slot on ${formattedDate} IST just opened with ${params.therapistName}. Visit their link to claim it.`,
    });
  },
};

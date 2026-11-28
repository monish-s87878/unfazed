import { addDays, addMinutes, format } from 'date-fns';
import { fromZonedTime, toZonedTime } from 'date-fns-tz';
import { dbStore } from '../db/store.ts';

export interface AvailableSlot {
  startIso: string;
  endIso: string;
  durationMinutes: number;
  therapistLocalLabel: string;
  clientLocalLabel: string;
  dateKeyClient: string;
}

function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

export const SchedulingService = {
  getOpenSlots(params: {
    therapistId: string;
    durationMinutes: number;
    clientTimezone: string;
    daysAhead?: number;
  }): AvailableSlot[] {
    const db = dbStore.getState();
    const availability = db.availabilities.find((a) => a.therapistId === params.therapistId);
    if (!availability) return [];

    const therapistTz = availability.timezone || 'Asia/Kolkata';
    const clientTz = params.clientTimezone || therapistTz;
    const duration = availability.allowedDurations.includes(params.durationMinutes)
      ? params.durationMinutes
      : 60;
    const buffer = availability.bufferMinutes ?? 15;
    const daysAhead = params.daysAhead ?? 14;

    const activeSessions = db.sessions.filter(
      (s) => s.therapistId === params.therapistId && s.status !== 'cancelled'
    );

    const now = new Date();
    const minLeadMs = 60 * 60 * 1000; // 1 hour minimum booking notice
    const slots: AvailableSlot[] = [];

    for (let dayIdx = 0; dayIdx < daysAhead; dayIdx++) {
      const targetDate = addDays(now, dayIdx);
      const zonedDay = toZonedTime(targetDate, therapistTz);
      const dateStr = format(zonedDay, 'yyyy-MM-dd');
      const dayOfWeek = zonedDay.getDay();

      const override = availability.overrides.find((o) => o.date === dateStr);
      if (override?.blocked) {
        continue;
      }

      const weekly = availability.weeklyTemplate.find((w) => w.dayOfWeek === dayOfWeek);
      const isEnabled = override ? !override.blocked : Boolean(weekly?.enabled);
      if (!isEnabled) continue;

      const startStr = override?.startTime || weekly?.startTime || '09:30';
      const endStr = override?.endTime || weekly?.endTime || '18:00';

      const startMins = parseTimeToMinutes(startStr);
      const endMins = parseTimeToMinutes(endStr);

      for (let cursor = startMins; cursor + duration <= endMins; cursor += duration + buffer) {
        const hh = String(Math.floor(cursor / 60)).padStart(2, '0');
        const mm = String(cursor % 60).padStart(2, '0');

        const startUtc = fromZonedTime(`${dateStr}T${hh}:${mm}:00`, therapistTz);
        const endUtc = addMinutes(startUtc, duration);

        if (startUtc.getTime() < now.getTime() + minLeadMs) {
          continue;
        }

        // Check conflict with existing booked sessions including buffer
        const hasOverlap = activeSessions.some((ses) => {
          const sesStart = new Date(ses.startIso).getTime() - buffer * 60_000;
          const sesEnd = new Date(ses.endIso).getTime() + buffer * 60_000;
          return startUtc.getTime() < sesEnd && endUtc.getTime() > sesStart;
        });

        if (hasOverlap) continue;

        const therapistLocalLabel = new Intl.DateTimeFormat('en-IN', {
          timeZone: therapistTz,
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        }).format(startUtc);

        const clientLocalLabel = new Intl.DateTimeFormat('en-US', {
          timeZone: clientTz,
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        }).format(startUtc);

        const zonedClientDay = toZonedTime(startUtc, clientTz);
        const dateKeyClient = format(zonedClientDay, 'yyyy-MM-dd');

        slots.push({
          startIso: startUtc.toISOString(),
          endIso: endUtc.toISOString(),
          durationMinutes: duration,
          therapistLocalLabel,
          clientLocalLabel,
          dateKeyClient,
        });
      }
    }

    return slots;
  },

  hasSlotConflict(params: {
    therapistId: string;
    startIso: string;
    durationMinutes: number;
  }): boolean {
    const db = dbStore.getState();
    const availability = db.availabilities.find((a) => a.therapistId === params.therapistId);
    const buffer = availability?.bufferMinutes ?? 15;
    const startMs = new Date(params.startIso).getTime();
    const endMs = startMs + params.durationMinutes * 60_000;

    return db.sessions.some((ses) => {
      if (ses.therapistId !== params.therapistId || ses.status === 'cancelled') {
        return false;
      }
      const sesStart = new Date(ses.startIso).getTime() - buffer * 60_000;
      const sesEnd = new Date(ses.endIso).getTime() + buffer * 60_000;
      return startMs < sesEnd && endMs > sesStart;
    });
  },
};

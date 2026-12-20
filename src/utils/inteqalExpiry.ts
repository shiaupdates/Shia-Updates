import type { InteqalAnnouncement } from '../types';

/**
 * India Standard Time (Asia/Kolkata) is fixed at UTC+05:30 with no Daylight Saving Time.
 */
export const ASIA_KOLKATA_TIMEZONE = 'Asia/Kolkata';
export const IST_OFFSET_MS = (5 * 60 + 30) * 60 * 1000; // 19,800,000 ms (+05:30)
export const INTEQAL_EXPIRY_WINDOW_HOURS = 24;
export const INTEQAL_EXPIRY_WINDOW_MS = INTEQAL_EXPIRY_WINDOW_HOURS * 60 * 60 * 1000; // 86,400,000 ms

export type InteqalLifecycleState = 'upcoming' | 'active' | 'expired' | 'archived';

/**
 * Normalize time strings (supports "18:00", "18:00:00", "6:00 PM", "06:30 am") into 24h { hour, minute }.
 */
export function parseTimeTo24Hour(rawTime: string): { hour: number; minute: number } | null {
  const cleaned = (rawTime || '').trim();
  if (!cleaned) return null;

  const amPmMatch = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i.exec(cleaned);
  if (amPmMatch) {
    let hour = Number(amPmMatch[1]);
    const minute = Number(amPmMatch[2]);
    const period = amPmMatch[3].toUpperCase();
    if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 1 || hour > 12 || minute < 0 || minute > 59) {
      return null;
    }
    if (period === 'AM') {
      hour = hour === 12 ? 0 : hour;
    } else {
      hour = hour === 12 ? 12 : hour + 12;
    }
    return { hour, minute };
  }

  const h24Match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(cleaned);
  if (h24Match) {
    const hour = Number(h24Match[1]);
    const minute = Number(h24Match[2]);
    if (!Number.isInteger(hour) || !Number.isInteger(minute) || hour < 0 || hour > 23 || minute < 0 || minute > 59) {
      return null;
    }
    return { hour, minute };
  }

  return null;
}

/**
 * Normalize a burial time string into strict "HH:mm" for HTML <input type="time"> controls.
 */
export function normalizeTimeForInput(rawTime: string): string {
  const parsed = parseTimeTo24Hour(rawTime);
  if (!parsed) return '14:00';
  return `${String(parsed.hour).padStart(2, '0')}:${String(parsed.minute).padStart(2, '0')}`;
}

/**
 * Parse a scheduled Namaz-e-Janaza date ("YYYY-MM-DD") and time in Asia/Kolkata (IST)
 * into a timezone-independent UTC epoch millisecond timestamp.
 */
export function parseFuneralDateTimeIstMs(burialDate: string, burialTime: string): number | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec((burialDate || '').trim());
  if (!dateMatch) return null;

  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]);
  const day = Number(dateMatch[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;

  // Validate calendar day (e.g., reject Feb 30)
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }

  const timeParsed = parseTimeTo24Hour(burialTime);
  if (!timeParsed) return null;

  const istClockAsUtcMs = Date.UTC(year, month - 1, day, timeParsed.hour, timeParsed.minute, 0, 0);
  return istClockAsUtcMs - IST_OFFSET_MS;
}

/**
 * Announcement Expiry DateTime = Funeral DateTime (Asia/Kolkata) + 24 Hours.
 */
export function computeInteqalExpiryMs(burialDate: string, burialTime: string): number | null {
  const funeralMs = parseFuneralDateTimeIstMs(burialDate, burialTime);
  if (funeralMs === null) return null;
  return funeralMs + INTEQAL_EXPIRY_WINDOW_MS;
}

/**
 * Resolve any stored Firestore Timestamp, Date, number, or ISO string into UTC epoch milliseconds.
 */
export function resolveTimestampMs(value: unknown): number | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value === 'string') {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value === 'object') {
    const obj = value as { toMillis?: unknown; seconds?: unknown; nanoseconds?: unknown };
    if (typeof obj.toMillis === 'function') {
      const ms = (obj.toMillis as () => number)();
      return Number.isFinite(ms) ? ms : null;
    }
    if (typeof obj.seconds === 'number' && Number.isFinite(obj.seconds)) {
      const nanos = typeof obj.nanoseconds === 'number' && Number.isFinite(obj.nanoseconds) ? obj.nanoseconds : 0;
      return obj.seconds * 1000 + Math.floor(nanos / 1_000_000);
    }
  }
  return null;
}

/**
 * Get the effective expiry timestamp (ms) for an Inteqal announcement.
 * Prefers the persisted `expiresAt` Timestamp and falls back to `burialDate` + `burialTime` + 24h in IST
 * for legacy records created prior to `expiresAt`.
 */
export function getInteqalExpiryMs(
  item: Pick<InteqalAnnouncement, 'burialDate' | 'burialTime' | 'expiresAt' | 'expireAt'>
): number | null {
  const stored = resolveTimestampMs(item.expireAt) ?? resolveTimestampMs(item.expiresAt);
  if (stored !== null) return stored;
  return computeInteqalExpiryMs(item.burialDate, item.burialTime);
}

/**
 * True if the Inteqal announcement has reached or passed its automatic expiry timestamp
 * (or has already been marked `expired`).
 */
export function isInteqalExpired(
  item: Pick<InteqalAnnouncement, 'status' | 'burialDate' | 'burialTime' | 'expiresAt' | 'expireAt'>,
  nowMs = Date.now()
): boolean {
  if (item.status === 'expired') return true;
  if (item.status === 'archived') return false;
  const expiryMs = getInteqalExpiryMs(item);
  if (expiryMs === null) return false;
  return nowMs >= expiryMs;
}

/**
 * Single source of truth for whether an Inteqal announcement is visible in ANY public listing or search.
 */
export function isInteqalPubliclyActive(
  item: Pick<InteqalAnnouncement, 'status' | 'moderationStatus' | 'burialDate' | 'burialTime' | 'expiresAt' | 'expireAt'>,
  nowMs = Date.now()
): boolean {
  if (item.status !== 'published') return false;
  if (item.moderationStatus && item.moderationStatus !== 'approved') return false;
  const expiryMs = getInteqalExpiryMs(item);
  if (expiryMs === null) return true;
  return nowMs < expiryMs;
}

/**
 * Compute detailed lifecycle state for publisher & admin dashboards.
 */
export function getInteqalLifecycleState(
  item: Pick<InteqalAnnouncement, 'status' | 'burialDate' | 'burialTime' | 'expiresAt'>,
  nowMs = Date.now()
): InteqalLifecycleState {
  if (item.status === 'archived') return 'archived';
  if (isInteqalExpired(item, nowMs)) return 'expired';
  const funeralMs = parseFuneralDateTimeIstMs(item.burialDate, item.burialTime);
  if (funeralMs !== null && nowMs < funeralMs) {
    return 'upcoming';
  }
  return 'active';
}

/**
 * Format a UTC epoch timestamp cleanly in India Standard Time (Asia/Kolkata).
 */
export function formatIstDateTimeLabel(ms: number): string {
  try {
    const formatted = new Intl.DateTimeFormat('en-IN', {
      timeZone: ASIA_KOLKATA_TIMEZONE,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    }).format(new Date(ms));
    return `${formatted} IST`;
  } catch {
    return new Date(ms).toISOString();
  }
}

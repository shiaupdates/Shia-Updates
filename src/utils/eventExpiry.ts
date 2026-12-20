import type { CommunityEvent } from '../types';
import { addDaysCalendarStr, isValidCalendarDate } from './eventDateValidation';
import { isEsalESawabCategoryLike } from './categoryMigration';
import {
  IST_OFFSET_MS,
  parseTimeTo24Hour,
  resolveTimestampMs,
  formatIstDateTimeLabel,
} from './inteqalExpiry';

export const DEFAULT_EVENT_DURATION_HOURS = 6;
export const DEFAULT_EVENT_DURATION_MS = DEFAULT_EVENT_DURATION_HOURS * 60 * 60 * 1000;
export const POST_EVENT_EXPIRE_WINDOW_HOURS = 24;
export const POST_EVENT_EXPIRE_WINDOW_MS = POST_EVENT_EXPIRE_WINDOW_HOURS * 60 * 60 * 1000;

export type EventExpirySource = Pick<
  CommunityEvent,
  | 'categoryId'
  | 'categoryName'
  | 'eventDate'
  | 'endDate'
  | 'fatehaDays'
  | 'startTime'
  | 'endTime'
  | 'status'
  | 'moderationStatus'
  | 'visibility'
  | 'endDateTime'
  | 'expireAt'
>;

export function parseIstDateTimeMs(dateStr: string, timeStr: string): number | null {
  const cleanDate = (dateStr || '').trim();
  if (!isValidCalendarDate(cleanDate)) return null;
  const parsedTime = parseTimeTo24Hour(timeStr);
  if (!parsedTime) return null;

  const [yStr, mStr, dStr] = cleanDate.split('-');
  const year = Number(yStr);
  const month = Number(mStr);
  const day = Number(dStr);
  const istClockAsUtcMs = Date.UTC(
    year,
    month - 1,
    day,
    parsedTime.hour,
    parsedTime.minute,
    0,
    0
  );
  return istClockAsUtcMs - IST_OFFSET_MS;
}

export function getEventLastCalendarDate(
  ev: Pick<CommunityEvent, 'categoryId' | 'categoryName' | 'eventDate' | 'endDate' | 'fatehaDays' | 'status'>
): string | null {
  const cleanStart = (ev.eventDate || '').trim();
  if (!isValidCalendarDate(cleanStart)) return null;

  const cleanEnd = (ev.endDate || '').trim();
  if (cleanEnd && isValidCalendarDate(cleanEnd) && cleanEnd >= cleanStart) {
    return cleanEnd;
  }

  const isEsal = isEsalESawabCategoryLike(ev.categoryId, ev.categoryName);
  if (isEsal) {
    if (typeof ev.fatehaDays === 'number' && Number.isFinite(ev.fatehaDays) && ev.fatehaDays >= 1) {
      return addDaysCalendarStr(cleanStart, Math.round(ev.fatehaDays) - 1);
    }
    if (ev.status === 'published') {
      return addDaysCalendarStr(cleanStart, 29);
    }
  }

  return cleanStart;
}

/**
 * Compute an event's end DateTime (UTC ms, Asia/Kolkata wall clock).
 * Rules:
 * - Multi-day events use the last day (`endDate` or `fatehaDays`).
 * - If `endTime` is given, use `lastDate + endTime` (if single-day and `endTime < startTime`, advance by 1 day for overnight gatherings).
 * - If `endTime` is omitted and `startTime` is given, use `lastDate + startTime + 6 hours`.
 * - If neither time is present (Esal E Sawab or legacy listing), use `lastDate 23:59:59 IST`.
 */
export function computeEventEndDateTimeMs(
  ev: Pick<
    CommunityEvent,
    'categoryId' | 'categoryName' | 'eventDate' | 'endDate' | 'fatehaDays' | 'startTime' | 'endTime' | 'status'
  >
): number | null {
  const lastDate = getEventLastCalendarDate(ev);
  if (!lastDate) return null;

  const cleanStartTime = (ev.startTime || '').trim();
  const cleanEndTime = (ev.endTime || '').trim();

  const parsedEndMs = cleanEndTime ? parseIstDateTimeMs(lastDate, cleanEndTime) : null;
  if (parsedEndMs !== null) {
    const cleanEventDate = (ev.eventDate || '').trim();
    if (cleanEventDate === lastDate && cleanStartTime) {
      const parsedStartMs = parseIstDateTimeMs(lastDate, cleanStartTime);
      if (parsedStartMs !== null && parsedEndMs < parsedStartMs) {
        return parsedEndMs + 24 * 60 * 60 * 1000;
      }
    }
    return parsedEndMs;
  }

  const parsedStartMs = cleanStartTime ? parseIstDateTimeMs(lastDate, cleanStartTime) : null;
  if (parsedStartMs !== null) {
    return parsedStartMs + DEFAULT_EVENT_DURATION_MS;
  }

  const endOfDayMs = parseIstDateTimeMs(lastDate, '23:59');
  return endOfDayMs !== null ? endOfDayMs + 59 * 1000 : null;
}

export function computeEventExpireAtMs(
  ev: Pick<
    CommunityEvent,
    'categoryId' | 'categoryName' | 'eventDate' | 'endDate' | 'fatehaDays' | 'startTime' | 'endTime' | 'status'
  >
): number | null {
  const endMs = computeEventEndDateTimeMs(ev);
  return endMs !== null ? endMs + POST_EVENT_EXPIRE_WINDOW_MS : null;
}

export function getEventEndDateTimeMs(
  ev: Pick<
    CommunityEvent,
    'categoryId' | 'categoryName' | 'eventDate' | 'endDate' | 'fatehaDays' | 'startTime' | 'endTime' | 'status' | 'endDateTime'
  >
): number | null {
  const stored = resolveTimestampMs(ev.endDateTime);
  if (stored !== null) return stored;
  return computeEventEndDateTimeMs(ev);
}

export function getEventExpireAtMs(
  ev: Pick<
    CommunityEvent,
    'categoryId' | 'categoryName' | 'eventDate' | 'endDate' | 'fatehaDays' | 'startTime' | 'endTime' | 'status' | 'endDateTime' | 'expireAt'
  >
): number | null {
  const stored = resolveTimestampMs(ev.expireAt);
  if (stored !== null) return stored;
  const endMs = getEventEndDateTimeMs(ev);
  return endMs !== null ? endMs + POST_EVENT_EXPIRE_WINDOW_MS : null;
}

/**
 * True once the event's endDateTime has passed or its status is completed/cancelled.
 * Public lists must exclude ended events immediately.
 */
export function isEventEnded(
  ev: Pick<
    CommunityEvent,
    'categoryId' | 'categoryName' | 'eventDate' | 'endDate' | 'fatehaDays' | 'startTime' | 'endTime' | 'status' | 'endDateTime'
  >,
  nowMs = Date.now()
): boolean {
  if (ev.status === 'completed' || ev.status === 'cancelled') return true;
  if (ev.status === 'draft') return false;
  const endMs = getEventEndDateTimeMs(ev);
  if (endMs === null) return false;
  return nowMs >= endMs;
}

/**
 * Single source of truth for whether an event is visible in public Home/Explore/Calendar/Search feeds.
 */
export function isEventPubliclyActive(
  ev: Pick<
    CommunityEvent,
    | 'categoryId'
    | 'categoryName'
    | 'eventDate'
    | 'endDate'
    | 'fatehaDays'
    | 'startTime'
    | 'endTime'
    | 'status'
    | 'moderationStatus'
    | 'visibility'
    | 'endDateTime'
  >,
  nowMs = Date.now()
): boolean {
  if (ev.status !== 'published' || ev.moderationStatus !== 'approved') return false;
  if (ev.visibility === 'private') return false;
  return !isEventEnded(ev, nowMs);
}

/**
 * True once endDateTime + 24 hours (`expireAt`) has elapsed and the listing is ready for TTL/Admin cleanup.
 */
export function isEventExpiredForCleanup(
  ev: Pick<
    CommunityEvent,
    'categoryId' | 'categoryName' | 'eventDate' | 'endDate' | 'fatehaDays' | 'startTime' | 'endTime' | 'status' | 'endDateTime' | 'expireAt'
  >,
  nowMs = Date.now()
): boolean {
  if (ev.status === 'draft') return false;
  const expireMs = getEventExpireAtMs(ev);
  if (expireMs === null) return false;
  return nowMs >= expireMs;
}

/**
 * True during the 24-hour organizer grace window after the event ended (`endDateTime <= now < expireAt`).
 */
export function isEventInPastGraceWindow(
  ev: Pick<
    CommunityEvent,
    'categoryId' | 'categoryName' | 'eventDate' | 'endDate' | 'fatehaDays' | 'startTime' | 'endTime' | 'status' | 'endDateTime' | 'expireAt'
  >,
  nowMs = Date.now()
): boolean {
  if (ev.status === 'draft') return false;
  return isEventEnded(ev, nowMs) && !isEventExpiredForCleanup(ev, nowMs);
}

export function computeNextWeeklyDates(
  eventDate: string,
  endDate?: string
): { eventDate: string; endDate?: string } {
  const nextStart = addDaysCalendarStr(eventDate, 7);
  const cleanEnd = (endDate || '').trim();
  if (cleanEnd && isValidCalendarDate(cleanEnd) && cleanEnd >= eventDate) {
    return {
      eventDate: nextStart,
      endDate: addDaysCalendarStr(cleanEnd, 7),
    };
  }
  return { eventDate: nextStart };
}

export function buildWeeklyInstanceDocId(parentId: string, nextEventDate: string): string {
  const safeParent = (parentId || 'ev').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  const safeDate = (nextEventDate || '').replace(/[^0-9]/g, '').slice(0, 8);
  return `ev_${safeParent}_w_${safeDate}`.slice(0, 128);
}

export function formatEventScheduleDeadline(ms: number | null): string {
  if (ms === null) return '';
  return formatIstDateTimeLabel(ms);
}

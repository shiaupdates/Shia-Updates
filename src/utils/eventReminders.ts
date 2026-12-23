import type {
  AttendanceStatus,
  CommunityEvent,
  CommunityNotification,
  LanguageCode,
} from '../types';
import { getTranslations, interpolate } from '../i18n/translations';
import { formatTime12h } from './formatters';
import { parseFuneralDateTimeIstMs } from './inteqalExpiry';

const STORAGE_EVENT_REMINDERS_ENABLED_KEY = 'shia_updates_event_reminders_enabled';
const STORAGE_SCHEDULED_REMINDERS_KEY = 'shia_updates_scheduled_event_reminders_v1';
const STORAGE_LOCAL_READ_REMINDERS_KEY = 'shia_updates_read_reminder_ids_v1';

const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
const POST_START_GRACE_MS = 30 * 60 * 1000;

export interface ScheduledEventReminder {
  eventId: string;
  title: string;
  eventDate: string;
  startTime: string;
  venueName?: string;
  city?: string;
  startMs: number;
  triggerAtMs: number;
  notifiedAtMs?: number;
  updatedAtMs: number;
}

export function getStoredEventRemindersEnabled(): boolean {
  try {
    const raw = localStorage.getItem(STORAGE_EVENT_REMINDERS_ENABLED_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function setStoredEventRemindersEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_EVENT_REMINDERS_ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage errors
  }
}

export function getStoredLocalReadReminderIds(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_LOCAL_READ_REMINDERS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((v): v is string => typeof v === 'string'));
    }
    return new Set();
  } catch {
    return new Set();
  }
}

export function markLocalReminderRead(notificationId: string): Set<string> {
  const next = getStoredLocalReadReminderIds();
  next.add(notificationId);
  try {
    localStorage.setItem(STORAGE_LOCAL_READ_REMINDERS_KEY, JSON.stringify(Array.from(next).slice(-120)));
  } catch {
    // Ignore storage errors
  }
  return next;
}

function loadScheduledReminders(): Record<string, ScheduledEventReminder> {
  try {
    const raw = localStorage.getItem(STORAGE_SCHEDULED_REMINDERS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, ScheduledEventReminder>;
    }
    return {};
  } catch {
    return {};
  }
}

function saveScheduledReminders(map: Record<string, ScheduledEventReminder>): void {
  try {
    const now = Date.now();
    // Prune stale reminders older than 24h after event start
    const cleaned: Record<string, ScheduledEventReminder> = {};
    for (const [id, rec] of Object.entries(map)) {
      if (rec && typeof rec.startMs === 'number' && now - rec.startMs < 24 * 60 * 60 * 1000) {
        cleaned[id] = rec;
      }
    }
    localStorage.setItem(STORAGE_SCHEDULED_REMINDERS_KEY, JSON.stringify(cleaned));
  } catch {
    // Ignore storage errors
  }
}

export function parseEventStartIstMs(
  eventDate: string | undefined,
  startTime?: string
): number | null {
  if (!eventDate) return null;
  const effectiveTime = (startTime || '').trim() || '09:00';
  return parseFuneralDateTimeIstMs(eventDate, effectiveTime);
}

export function syncReminderForAttendance(
  event: Pick<CommunityEvent, 'id' | 'title' | 'eventDate' | 'startTime' | 'venueName' | 'city' | 'visibility'>,
  status: AttendanceStatus,
  enabled: boolean
): void {
  const map = loadScheduledReminders();
  if (status === 'no' || event.visibility === 'private') {
    if (map[event.id]) {
      delete map[event.id];
      saveScheduledReminders(map);
    }
    return;
  }

  const startMs = parseEventStartIstMs(event.eventDate, event.startTime);
  if (startMs === null) return;
  const now = Date.now();
  if (startMs + POST_START_GRACE_MS <= now) return;

  const existing = map[event.id];
  map[event.id] = {
    eventId: event.id,
    title: event.title,
    eventDate: event.eventDate,
    startTime: (event.startTime || '').trim() || '09:00',
    venueName: event.venueName,
    city: event.city,
    startMs,
    triggerAtMs: startMs - TWO_HOURS_MS,
    notifiedAtMs: existing?.notifiedAtMs,
    updatedAtMs: now,
  };
  saveScheduledReminders(map);

  if (
    enabled &&
    typeof window !== 'undefined' &&
    'Notification' in window &&
    Notification.permission === 'default'
  ) {
    try {
      void Notification.requestPermission().catch(() => undefined);
    } catch {
      // Ignore permission request failures in restricted environments
    }
  }
}

export function backfillRemindersForAttendances(
  events: CommunityEvent[],
  attendanceMap: Record<string, AttendanceStatus>
): void {
  const map = loadScheduledReminders();
  const now = Date.now();
  let changed = false;

  for (const [eventId, status] of Object.entries(attendanceMap)) {
    if (status === 'no') {
      if (map[eventId]) {
        delete map[eventId];
        changed = true;
      }
      continue;
    }
    const ev = events.find((e) => e.id === eventId);
    if (!ev || ev.visibility === 'private') {
      if (map[eventId]) {
        delete map[eventId];
        changed = true;
      }
      continue;
    }
    const startMs = parseEventStartIstMs(ev.eventDate, ev.startTime);
    if (startMs === null || startMs + POST_START_GRACE_MS <= now) continue;
    const prev = map[eventId];
    if (!prev || prev.startMs !== startMs || prev.title !== ev.title) {
      map[eventId] = {
        eventId: ev.id,
        title: ev.title,
        eventDate: ev.eventDate,
        startTime: (ev.startTime || '').trim() || '09:00',
        venueName: ev.venueName,
        city: ev.city,
        startMs,
        triggerAtMs: startMs - TWO_HOURS_MS,
        notifiedAtMs: prev?.notifiedAtMs,
        updatedAtMs: now,
      };
      changed = true;
    }
  }

  if (changed) {
    saveScheduledReminders(map);
  }
}

export function getScheduledRemindersCount(): number {
  const map = loadScheduledReminders();
  const now = Date.now();
  return Object.values(map).filter((r) => r.startMs + POST_START_GRACE_MS > now).length;
}

export function evaluateDueEventReminders(
  enabled: boolean,
  nowMs = Date.now(),
  lang: LanguageCode = 'en'
): CommunityNotification[] {
  if (!enabled) return [];
  const t = getTranslations(lang);
  const map = loadScheduledReminders();
  const dueNotifications: CommunityNotification[] = [];
  let changed = false;

  const sorted = Object.values(map).sort((a, b) => a.startMs - b.startMs);
  for (const rec of sorted) {
    if (nowMs >= rec.triggerAtMs && nowMs < rec.startMs + POST_START_GRACE_MS) {
      const place = [rec.venueName, rec.city].filter(Boolean).join(', ');
      const timeLabel = rec.startTime ? formatTime12h(rec.startTime) : '';
      const minutesLeft = Math.max(0, Math.round((rec.startMs - nowMs) / 60_000));
      const timingPhrase =
        minutesLeft >= 60
          ? t.commonMisc.reminderInTwoHours
          : minutesLeft > 5
          ? interpolate(t.commonMisc.reminderInMinutes, { minutes: minutesLeft })
          : t.commonMisc.reminderStartingSoon;

      const message = `${rec.title} ${timingPhrase}${timeLabel ? ` (${timeLabel})` : ''}${
        place ? ` · ${place}` : ''
      }.`;

      dueNotifications.push({
        id: `rem_${rec.eventId}`,
        targetUid: 'local',
        city: rec.city || 'Event Reminder',
        title: `Reminder: ${rec.title}`,
        message,
        type: 'reminder',
        eventId: rec.eventId,
        createdAt: new Date(rec.triggerAtMs).toISOString(),
      });

      if (!rec.notifiedAtMs) {
        rec.notifiedAtMs = nowMs;
        changed = true;
        if (
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          try {
            new Notification(`Reminder: ${rec.title}`, {
              body: message,
              tag: `event-reminder-${rec.eventId}`,
            });
          } catch {
            // Ignore browser Notification failures
          }
        }
      }
    }
  }

  if (changed) {
    saveScheduledReminders(map);
  }

  return dueNotifications;
}

import type { CommunityEvent, EventCategory, LanguageCode } from '../types';
import { addDaysCalendarStr, getIstTodayDateStr } from './eventDateValidation';
import { isEventEnded } from './eventExpiry';

export function getTodayDateStr(): string {
  return getIstTodayDateStr();
}

export function addDaysToDateStr(baseDate: string, days: number): string {
  return addDaysCalendarStr(baseDate, days);
}

export function getEffectiveEventEndDate(ev: CommunityEvent): string {
  const isFateha =
    ev.categoryId === 'cat_esal_e_sawab' ||
    ev.categoryId === 'cat_fateha' ||
    /\b(esal[\s-]*e[\s-]*sawab|esale[\s-]*sawab|fateha|fatiha|fatihah)\b/i.test(
      (ev.categoryName || '').trim()
    );
  if (ev.endDate && ev.endDate >= ev.eventDate) {
    return ev.endDate;
  }
  if (isFateha) {
    if (typeof ev.fatehaDays === 'number' && Number.isFinite(ev.fatehaDays) && ev.fatehaDays >= 1) {
      return addDaysToDateStr(ev.eventDate, Math.round(ev.fatehaDays) - 1);
    }
    if (ev.status === 'published') {
      return addDaysToDateStr(ev.eventDate, 29);
    }
  }
  return ev.eventDate;
}

export function isPastEvent(ev: CommunityEvent, _todayStr = getTodayDateStr()): boolean {
  return isEventEnded(ev);
}

export function isEventOnDate(ev: CommunityEvent, targetDate: string, nowMs = Date.now()): boolean {
  if (isEventEnded(ev, nowMs)) return false;
  const end = getEffectiveEventEndDate(ev);
  return targetDate >= ev.eventDate && targetDate <= end;
}

export function formatReadableDate(dateStr: string, lang: LanguageCode = 'en'): string {
  const cleaned = (dateStr || '').trim();
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(cleaned);
  if (!match) return cleaned;
  const [, yStr, mStr, dStr] = match;
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  const dt = new Date(Date.UTC(y, m - 1, d, 6, 30, 0));
  if (Number.isNaN(dt.getTime())) return cleaned;
  const locale = lang === 'hi' ? 'hi-IN' : lang === 'ur' ? 'ur-PK' : 'en-IN';
  return dt.toLocaleDateString(locale, {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTime12h(time24: string): string {
  const cleaned = (time24 || '').trim();
  if (!cleaned) return '';
  const amPmMatch = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)$/i.exec(cleaned);
  if (amPmMatch) {
    const h = Number(amPmMatch[1]);
    const m = Number(amPmMatch[2]);
    if (Number.isInteger(h) && Number.isInteger(m) && h >= 1 && h <= 12 && m >= 0 && m <= 59) {
      return `${h}:${String(m).padStart(2, '0')} ${amPmMatch[3].toUpperCase()}`;
    }
  }
  const h24Match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(cleaned);
  if (!h24Match) return cleaned;
  const hh = Number(h24Match[1]);
  const mm = Number(h24Match[2]);
  if (!Number.isInteger(hh) || !Number.isInteger(mm) || hh < 0 || hh > 23 || mm < 0 || mm > 59) {
    return cleaned;
  }
  const period = hh >= 12 ? 'PM' : 'AM';
  const hour12 = hh % 12 === 0 ? 12 : hh % 12;
  return `${hour12}:${String(mm).padStart(2, '0')} ${period}`;
}

export function computeDurationLabel(startTime: string, endTime: string): string {
  if (!startTime || !endTime) return '';
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  let diffMins = eh * 60 + em - (sh * 60 + sm);
  if (diffMins <= 0) diffMins += 24 * 60;
  const hrs = Math.floor(diffMins / 60);
  const mins = diffMins % 60;
  if (hrs > 0 && mins > 0) return `${hrs} hr ${mins} min`;
  if (hrs > 0) return `${hrs} hr`;
  return `${mins} min`;
}

function isInteqalCategoryLike(id?: string, name?: string): boolean {
  if (id === 'cat_intaqal') return true;
  if (!name) return false;
  return /^int[ae]qal(\s+announcements?)?$/i.test(name.trim());
}

function localizedInteqalLabel(lang: LanguageCode): string {
  if (lang === 'hi') return 'इंतिक़ाल';
  if (lang === 'ur') return 'انتقال';
  return 'Inteqal';
}

export function getCategoryLabel(cat: EventCategory | undefined, lang: LanguageCode): string {
  if (!cat) return '';
  if (isInteqalCategoryLike(cat.id, cat.name)) {
    return localizedInteqalLabel(lang);
  }
  if (lang === 'hi' && cat.nameHi) return cat.nameHi;
  if (lang === 'ur' && cat.nameUr) return cat.nameUr;
  return cat.name;
}

export function getEventCategoryLabel(
  cat: EventCategory | undefined,
  event: Pick<CommunityEvent, 'categoryId' | 'categoryName'>,
  lang: LanguageCode
): string {
  if (isInteqalCategoryLike(cat?.id || event.categoryId, cat?.name || event.categoryName)) {
    return localizedInteqalLabel(lang);
  }
  return getCategoryLabel(cat, lang) || event.categoryName;
}

export function buildGoogleMapsDirectionsUrl(ev: CommunityEvent): string {
  const venueParts = [ev.venueName, ev.address, ev.city].filter(Boolean).join(', ');
  const query = encodeURIComponent(ev.mapQuery || venueParts);
  return `https://www.google.com/maps/search/?api=1&query=${query}`;
}

export function downloadEventIcs(ev: CommunityEvent): void {
  const cleanDate = ev.eventDate.replace(/-/g, '');
  const cleanStart = (ev.startTime || '09:00').replace(':', '') + '00';
  const cleanEnd = (ev.endTime || '10:00').replace(':', '') + '00';
  const locationLine = [ev.venueName, ev.address, ev.city].filter(Boolean).join(', ');
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Shia Updates//Community Events//EN',
    'BEGIN:VEVENT',
    `UID:${ev.id}@shiaupdates.app`,
    `DTSTART:${cleanDate}T${cleanStart}`,
    `DTEND:${cleanDate}T${cleanEnd}`,
    `SUMMARY:${ev.title}`,
    `LOCATION:${locationLine}`,
    `DESCRIPTION:${ev.description.replace(/\n/g, '\\n')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${ev.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadInteqalIcs(item: {
  id: string;
  deceasedName: string;
  fatherName?: string;
  burialDate: string;
  burialTime?: string;
  graveyardName?: string;
  graveyardLocation?: string;
  city?: string;
  janazaPlace?: string;
}): void {
  const cleanDate = (item.burialDate || '').replace(/-/g, '');
  if (cleanDate.length !== 8) return;

  let startHour = 9;
  let startMin = 0;
  const rawTime = (item.burialTime || '').trim();
  const match24 = /^(\d{1,2}):(\d{2})/.exec(rawTime);
  if (match24) {
    startHour = Math.min(23, Math.max(0, Number(match24[1])));
    startMin = Math.min(59, Math.max(0, Number(match24[2])));
    if (/pm/i.test(rawTime) && startHour < 12) startHour += 12;
    if (/am/i.test(rawTime) && startHour === 12) startHour = 0;
  }

  const endTotalMin = startHour * 60 + startMin + 60;
  const endHour = Math.floor(endTotalMin / 60) % 24;
  const endMin = endTotalMin % 60;
  const pad2 = (n: number) => String(n).padStart(2, '0');

  const dtStart = `${cleanDate}T${pad2(startHour)}${pad2(startMin)}00`;
  const dtEnd = `${cleanDate}T${pad2(endHour)}${pad2(endMin)}00`;
  const locationLine = [item.graveyardName, item.graveyardLocation, item.city]
    .map((v) => (v || '').trim())
    .filter(Boolean)
    .join(', ');
  const summary = `Inteqal: ${item.deceasedName}`;
  const descParts = [
    `Namaz-e-Janaza / Tadfeen: ${item.deceasedName}`,
    item.fatherName ? `Walid/Walida: ${item.fatherName}` : '',
    item.janazaPlace ? `Janaza Place: ${item.janazaPlace}` : '',
    locationLine ? `Qabristan: ${locationLine}` : '',
    'Surah Fatiha aur Namaz-e-Wehshat ki guzarish.',
  ].filter(Boolean);

  const escapeIcs = (val: string) =>
    val.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Shia Updates//Inteqal Notices//EN',
    'BEGIN:VEVENT',
    `UID:inteqal-${item.id}@shiaupdates.app`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcs(summary)}`,
    `LOCATION:${escapeIcs(locationLine)}`,
    `DESCRIPTION:${escapeIcs(descParts.join('\n'))}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `inteqal-${item.deceasedName.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) || 'notice'}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportRowsToCsv(filename: string, headers: string[], rows: (string | number | boolean)[][]): void {
  const escape = (val: string | number | boolean) => `"${String(val).replace(/"/g, '""')}"`;
  const csvContent = [headers.map(escape).join(','), ...rows.map((r) => r.map(escape).join(','))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const MAX_EVENT_RADIUS_KM = 72;

const CITY_COORDINATES: Array<{ name: string; lat: number; lng: number }> = [
  { name: 'Mumbai', lat: 19.076, lng: 72.8777 },
  { name: 'Pune', lat: 18.5204, lng: 73.8567 },
  { name: 'Ahmedabad', lat: 23.0225, lng: 72.5714 },
  { name: 'Hyderabad', lat: 17.385, lng: 78.4867 },
  { name: 'Delhi', lat: 28.7041, lng: 77.1025 },
  { name: 'Lucknow', lat: 26.8467, lng: 80.9462 },
  { name: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  { name: 'Chennai', lat: 13.0827, lng: 80.2707 },
  { name: 'Karbala', lat: 32.616, lng: 44.0249 },
  { name: 'Najaf', lat: 31.9996, lng: 44.3358 },
  { name: 'Baghdad', lat: 33.3152, lng: 44.3661 },
  { name: 'Mashhad', lat: 36.2605, lng: 59.6168 },
  { name: 'Qom', lat: 34.6416, lng: 50.8746 },
  { name: 'Tehran', lat: 35.6892, lng: 51.389 },
  { name: 'Karachi', lat: 24.8607, lng: 67.0011 },
  { name: 'Lahore', lat: 31.5204, lng: 74.3587 },
  { name: 'Islamabad', lat: 33.6844, lng: 73.0479 },
  { name: 'London', lat: 51.5072, lng: -0.1276 },
  { name: 'Birmingham', lat: 52.4862, lng: -1.8904 },
  { name: 'Dearborn', lat: 42.3223, lng: -83.1763 },
  { name: 'Houston', lat: 29.7604, lng: -95.3698 },
  { name: 'New York', lat: 40.7128, lng: -74.006 },
  { name: 'Chicago', lat: 41.8781, lng: -87.6298 },
  { name: 'Toronto', lat: 43.6532, lng: -79.3832 },
  { name: 'Vancouver', lat: 49.2827, lng: -123.1207 },
  { name: 'Sydney', lat: -33.8688, lng: 151.2093 },
];

export function getCityCoordinates(cityName: string): { lat: number; lng: number } | null {
  const normalized = (cityName || '').trim().toLowerCase();
  if (!normalized) return null;
  const match = CITY_COORDINATES.find((c) => c.name.toLowerCase() === normalized);
  return match ? { lat: match.lat, lng: match.lng } : null;
}

export function calculateDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function getEventCoordinates(
  ev: Pick<CommunityEvent, 'latitude' | 'longitude' | 'city'>
): { lat: number; lng: number } | null {
  if (
    typeof ev.latitude === 'number' &&
    Number.isFinite(ev.latitude) &&
    typeof ev.longitude === 'number' &&
    Number.isFinite(ev.longitude)
  ) {
    return { lat: ev.latitude, lng: ev.longitude };
  }
  return getCityCoordinates(ev.city);
}

export function getDistanceToEventKm(
  ev: Pick<CommunityEvent, 'latitude' | 'longitude' | 'city'>,
  userCoords: { lat: number; lng: number } | null
): number | null {
  if (!userCoords) return null;
  const evCoords = getEventCoordinates(ev);
  if (!evCoords) return null;
  return calculateDistanceKm(userCoords.lat, userCoords.lng, evCoords.lat, evCoords.lng);
}

export function isEventWithinRadius(
  ev: Pick<CommunityEvent, 'latitude' | 'longitude' | 'city'>,
  userCoords: { lat: number; lng: number } | null,
  maxRadiusKm = MAX_EVENT_RADIUS_KM
): boolean {
  const dist = getDistanceToEventKm(ev, userCoords);
  if (dist === null) return false;
  return dist <= maxRadiusKm;
}

export function formatDistanceLabel(distanceKm: number | null): string | null {
  if (distanceKm === null || !Number.isFinite(distanceKm)) return null;
  if (distanceKm < 1) return '< 1 km';
  if (distanceKm < 10) return `${distanceKm.toFixed(1)} km`;
  return `${Math.round(distanceKm)} km`;
}

export function matchNearestIndianCity(lat: number, lng: number, availableCityNames: string[]): string {
  let best = 'Mumbai';
  let minDist = Infinity;
  for (const c of CITY_COORDINATES) {
    if (availableCityNames.length > 0 && !availableCityNames.includes(c.name)) continue;
    const dist = calculateDistanceKm(lat, lng, c.lat, c.lng);
    if (dist < minDist) {
      minDist = dist;
      best = c.name;
    }
  }
  return best;
}

export function sanitizeExternalBannerUrl(raw: string | undefined | null): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;

  // Reject explicit non-HTTP(S) schemes (e.g. javascript:, data:, vbscript:, file:)
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed) && !/^https?:\/\//i.test(trimmed)) {
    return null;
  }

  // Reject relative paths or protocol-relative URLs without a real host
  if (trimmed.startsWith('/')) {
    return null;
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!parsed.hostname || !parsed.hostname.includes('.')) {
      return null;
    }
    const normalized = parsed.toString();
    return normalized.length <= 400 ? normalized : null;
  } catch {
    return null;
  }
}


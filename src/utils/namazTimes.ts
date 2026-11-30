import type { NamazAlertPrayerKey } from '../types';
import { getCityCoordinates } from './formatters';

export type NamazScheduleSlotKey =
  | 'fajr'
  | 'sunrise'
  | 'dhuhr'
  | 'asr'
  | 'sunset'
  | 'maghrib'
  | 'isha'
  | 'midnight';

export interface NamazSlotTime {
  key: NamazScheduleSlotKey;
  time24: string; // HH:mm in city's local timezone
  minutesOfDay: number; // 0..1439 (midnight can be >= 1440 before wrapping)
  epochMs: number; // Exact UTC epoch ms for today in the city's timezone
}

export interface DailyNamazSchedule {
  city: string;
  dateStr: string; // YYYY-MM-DD in city's local timezone
  timeZone: string;
  latitude: number;
  longitude: number;
  methodLabel: string;
  slots: Record<NamazScheduleSlotKey, NamazSlotTime>;
  orderedSlots: NamazSlotTime[];
}

export const SUBSCRIBABLE_NAMAZ_PRAYERS: readonly NamazAlertPrayerKey[] = [
  'fajr',
  'dhuhr',
  'maghrib',
  'isha',
] as const;

interface CityGeoZone {
  lat: number;
  lng: number;
  timeZone: string;
}

const CITY_GEO_ZONES: Record<string, CityGeoZone> = {
  mumbai: { lat: 19.076, lng: 72.8777, timeZone: 'Asia/Kolkata' },
  pune: { lat: 18.5204, lng: 73.8567, timeZone: 'Asia/Kolkata' },
  ahmedabad: { lat: 23.0225, lng: 72.5714, timeZone: 'Asia/Kolkata' },
  hyderabad: { lat: 17.385, lng: 78.4867, timeZone: 'Asia/Kolkata' },
  delhi: { lat: 28.7041, lng: 77.1025, timeZone: 'Asia/Kolkata' },
  lucknow: { lat: 26.8467, lng: 80.9462, timeZone: 'Asia/Kolkata' },
  bengaluru: { lat: 12.9716, lng: 77.5946, timeZone: 'Asia/Kolkata' },
  chennai: { lat: 13.0827, lng: 80.2707, timeZone: 'Asia/Kolkata' },
  kolkata: { lat: 22.5726, lng: 88.3639, timeZone: 'Asia/Kolkata' },
  jaipur: { lat: 26.9124, lng: 75.7873, timeZone: 'Asia/Kolkata' },
  karbala: { lat: 32.616, lng: 44.0249, timeZone: 'Asia/Baghdad' },
  najaf: { lat: 31.9996, lng: 44.3358, timeZone: 'Asia/Baghdad' },
  baghdad: { lat: 33.3152, lng: 44.3661, timeZone: 'Asia/Baghdad' },
  mashhad: { lat: 36.2605, lng: 59.6168, timeZone: 'Asia/Tehran' },
  qom: { lat: 34.6416, lng: 50.8746, timeZone: 'Asia/Tehran' },
  tehran: { lat: 35.6892, lng: 51.389, timeZone: 'Asia/Tehran' },
  karachi: { lat: 24.8607, lng: 67.0011, timeZone: 'Asia/Karachi' },
  lahore: { lat: 31.5204, lng: 74.3587, timeZone: 'Asia/Karachi' },
  islamabad: { lat: 33.6844, lng: 73.0479, timeZone: 'Asia/Karachi' },
  london: { lat: 51.5072, lng: -0.1276, timeZone: 'Europe/London' },
  birmingham: { lat: 52.4862, lng: -1.8904, timeZone: 'Europe/London' },
  dearborn: { lat: 42.3223, lng: -83.1763, timeZone: 'America/Detroit' },
  houston: { lat: 29.7604, lng: -95.3698, timeZone: 'America/Chicago' },
  'new york': { lat: 40.7128, lng: -74.006, timeZone: 'America/New_York' },
  chicago: { lat: 41.8781, lng: -87.6298, timeZone: 'America/Chicago' },
  toronto: { lat: 43.6532, lng: -79.3832, timeZone: 'America/Toronto' },
  vancouver: { lat: 49.2827, lng: -123.1207, timeZone: 'America/Vancouver' },
  sydney: { lat: -33.8688, lng: 151.2093, timeZone: 'Australia/Sydney' },
};

export function resolveCityGeoZone(cityName: string): CityGeoZone {
  const key = (cityName || '').trim().toLowerCase();
  if (key && CITY_GEO_ZONES[key]) {
    return CITY_GEO_ZONES[key];
  }
  const coords = getCityCoordinates(cityName);
  const browserTz =
    typeof Intl !== 'undefined'
      ? Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata'
      : 'Asia/Kolkata';
  if (coords) {
    return { lat: coords.lat, lng: coords.lng, timeZone: 'Asia/Kolkata' };
  }
  return { lat: 19.076, lng: 72.8777, timeZone: browserTz };
}

function getDatePartsInTimeZone(date: Date, timeZone: string): {
  year: number;
  month: number;
  day: number;
} {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const map: Record<string, string> = {};
    for (const p of parts) {
      if (p.type !== 'literal') map[p.type] = p.value;
    }
    const year = Number(map.year);
    const month = Number(map.month);
    const day = Number(map.day);
    if (Number.isFinite(year) && Number.isFinite(month) && Number.isFinite(day)) {
      return { year, month, day };
    }
  } catch {
    // Fallback below
  }
  return {
    year: date.getFullYear(),
    month: date.getMonth() + 1,
    day: date.getDate(),
  };
}

function getTimeZoneOffsetHours(date: Date, timeZone: string): number {
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      timeZoneName: 'shortOffset',
    }).formatToParts(date);
    const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value || '';
    const match = /^GMT([+-])(\d{1,2})(?::(\d{2}))?$/.exec(tzPart.trim());
    if (match) {
      const sign = match[1] === '-' ? -1 : 1;
      const hrs = Number(match[2]);
      const mins = Number(match[3] || '0');
      return sign * (hrs + mins / 60);
    }
    if (tzPart.trim() === 'GMT' || tzPart.trim() === 'UTC') return 0;
  } catch {
    // Fallback below
  }
  return -date.getTimezoneOffset() / 60;
}

const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

function dsin(d: number): number {
  return Math.sin(d * DEG2RAD);
}
function dcos(d: number): number {
  return Math.cos(d * DEG2RAD);
}
function dtan(d: number): number {
  return Math.tan(d * DEG2RAD);
}
function darccos(x: number): number {
  return Math.acos(Math.max(-1, Math.min(1, x))) * RAD2DEG;
}
function darctan2(y: number, x: number): number {
  return Math.atan2(y, x) * RAD2DEG;
}
function darccot(x: number): number {
  return Math.atan(1 / x) * RAD2DEG;
}
function fixAngle(a: number): number {
  return ((a % 360) + 360) % 360;
}
function fixHour(h: number): number {
  return ((h % 24) + 24) % 24;
}

function julianDate(year: number, month: number, day: number): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const A = Math.floor(y / 100);
  const B = 2 - A + Math.floor(A / 4);
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + B - 1524.5;
}

function sunPosition(jd: number): { decl: number; eqTime: number } {
  const D = jd - 2451545.0;
  const g = fixAngle(357.529 + 0.98560028 * D);
  const q = fixAngle(280.459 + 0.98564736 * D);
  const L = fixAngle(q + 1.915 * dsin(g) + 0.02 * dsin(2 * g));
  const e = 23.439 - 0.00000036 * D;
  const RA = darctan2(dcos(e) * dsin(L), dcos(L)) / 15;
  const eqTime = q / 15 - fixHour(RA);
  const decl = Math.asin(dsin(e) * dsin(L)) * RAD2DEG;
  return { decl, eqTime };
}

function sunAngleTimeHours(
  jd: number,
  lat: number,
  angleDeg: number,
  baseHours: number,
  direction: 'ccw' | 'cw'
): number {
  const { decl, eqTime } = sunPosition(jd + baseHours / 24);
  const noon = fixHour(12 - eqTime);
  const num = -dsin(angleDeg) - dsin(decl) * dsin(lat);
  const den = dcos(decl) * dcos(lat);
  const ratio = Math.max(-0.999, Math.min(0.999, num / den));
  const t = darccos(ratio) / 15;
  return noon + (direction === 'ccw' ? -t : t);
}

function asrTimeHours(jd: number, lat: number, baseHours: number, shadowFactor = 1): number {
  const { decl, eqTime } = sunPosition(jd + baseHours / 24);
  const noon = fixHour(12 - eqTime);
  const angle = -darccot(shadowFactor + dtan(Math.abs(lat - decl)));
  const num = -dsin(angle) - dsin(decl) * dsin(lat);
  const den = dcos(decl) * dcos(lat);
  const ratio = Math.max(-0.999, Math.min(0.999, num / den));
  const t = darccos(ratio) / 15;
  return noon + t;
}

function midDayHours(jd: number, baseHours: number): number {
  const { eqTime } = sunPosition(jd + baseHours / 24);
  return fixHour(12 - eqTime);
}

function hoursToTime24(hours: number): { time24: string; minutesOfDay: number } {
  const normalized = fixHour(hours);
  const totalMins = Math.round(normalized * 60) % (24 * 60);
  const hh = Math.floor(totalMins / 60);
  const mm = totalMins % 60;
  return {
    time24: `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`,
    minutesOfDay: totalMins,
  };
}

/**
 * Computes daily Shia Ithna 'Ashari (Ja'fari) prayer times for a given city and reference date.
 * Uses Tehran/Qom Ja'fari standard angles: Fajr 16°, Sunrise/Sunset 0.833°, Maghrib 4°, Isha 14°.
 */
export function computeShiaNamazSchedule(
  cityName: string,
  referenceDate: Date = new Date()
): DailyNamazSchedule {
  const geo = resolveCityGeoZone(cityName);
  const { year, month, day } = getDatePartsInTimeZone(referenceDate, geo.timeZone);
  const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
  const noonUtcGuess = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  const tzOffsetHours = getTimeZoneOffsetHours(noonUtcGuess, geo.timeZone);

  const jd = julianDate(year, month, day) - geo.lng / (15 * 24);

  // Two-iteration refinement for accurate solar declination
  let fajrH = sunAngleTimeHours(jd, geo.lat, 16, 5, 'ccw');
  let sunriseH = sunAngleTimeHours(jd, geo.lat, 0.833, 6, 'ccw');
  let dhuhrH = midDayHours(jd, 12);
  let asrH = asrTimeHours(jd, geo.lat, 13, 1);
  let sunsetH = sunAngleTimeHours(jd, geo.lat, 0.833, 18, 'cw');
  let maghribH = sunAngleTimeHours(jd, geo.lat, 4, 18.3, 'cw');
  let ishaH = sunAngleTimeHours(jd, geo.lat, 14, 19.5, 'cw');

  fajrH = sunAngleTimeHours(jd, geo.lat, 16, fajrH, 'ccw');
  sunriseH = sunAngleTimeHours(jd, geo.lat, 0.833, sunriseH, 'ccw');
  dhuhrH = midDayHours(jd, dhuhrH) + 1 / 60; // +1 min ihtiyat past solar zenith
  asrH = asrTimeHours(jd, geo.lat, asrH, 1);
  sunsetH = sunAngleTimeHours(jd, geo.lat, 0.833, sunsetH, 'cw');
  maghribH = sunAngleTimeHours(jd, geo.lat, 4, maghribH, 'cw');
  ishaH = sunAngleTimeHours(jd, geo.lat, 14, ishaH, 'cw');

  const adjustToLocal = (solarHours: number) => solarHours + tzOffsetHours - geo.lng / 15;

  const localFajr = adjustToLocal(fajrH);
  const localSunrise = adjustToLocal(sunriseH);
  const localDhuhr = adjustToLocal(dhuhrH);
  const localAsr = adjustToLocal(asrH);
  const localSunset = adjustToLocal(sunsetH);
  const localMaghrib = adjustToLocal(maghribH);
  const localIsha = adjustToLocal(ishaH);
  const nightSpan = fixHour(localFajr - localSunset);
  const localMidnight = localSunset + nightSpan / 2;

  const dayMidnightUtcMs = Date.UTC(year, month - 1, day, 0, 0, 0) - tzOffsetHours * 3600 * 1000;

  const buildSlot = (
    key: NamazScheduleSlotKey,
    localHours: number,
    allowNextDayRollover = false
  ): NamazSlotTime => {
    const { time24, minutesOfDay } = hoursToTime24(localHours);
    let epochMs = dayMidnightUtcMs + minutesOfDay * 60 * 1000;
    if (allowNextDayRollover && localHours >= 24) {
      epochMs = dayMidnightUtcMs + (24 * 60 + minutesOfDay) * 60 * 1000;
    }
    return { key, time24, minutesOfDay, epochMs };
  };

  const slots: Record<NamazScheduleSlotKey, NamazSlotTime> = {
    fajr: buildSlot('fajr', localFajr),
    sunrise: buildSlot('sunrise', localSunrise),
    dhuhr: buildSlot('dhuhr', localDhuhr),
    asr: buildSlot('asr', localAsr),
    sunset: buildSlot('sunset', localSunset),
    maghrib: buildSlot('maghrib', localMaghrib),
    isha: buildSlot('isha', localIsha),
    midnight: buildSlot('midnight', localMidnight, true),
  };

  const orderedSlots: NamazSlotTime[] = [
    slots.fajr,
    slots.sunrise,
    slots.dhuhr,
    slots.asr,
    slots.sunset,
    slots.maghrib,
    slots.isha,
    slots.midnight,
  ];

  return {
    city: cityName || 'Mumbai',
    dateStr,
    timeZone: geo.timeZone,
    latitude: geo.lat,
    longitude: geo.lng,
    methodLabel: "Shia Ithna 'Ashari (Ja'fari)",
    slots,
    orderedSlots,
  };
}

export function getNextUpcomingNamaz(
  schedule: DailyNamazSchedule,
  nowMs: number = Date.now()
): { key: NamazAlertPrayerKey; slot: NamazSlotTime; isTomorrow: boolean; diffMinutes: number } {
  for (const key of SUBSCRIBABLE_NAMAZ_PRAYERS) {
    const slot = schedule.slots[key];
    if (slot.epochMs > nowMs) {
      return {
        key,
        slot,
        isTomorrow: false,
        diffMinutes: Math.max(1, Math.round((slot.epochMs - nowMs) / 60000)),
      };
    }
  }
  const tomorrow = new Date(nowMs + 24 * 60 * 60 * 1000);
  const tomorrowSchedule = computeShiaNamazSchedule(schedule.city, tomorrow);
  const fajrTomorrow = tomorrowSchedule.slots.fajr;
  return {
    key: 'fajr',
    slot: fajrTomorrow,
    isTomorrow: true,
    diffMinutes: Math.max(1, Math.round((fajrTomorrow.epochMs - nowMs) / 60000)),
  };
}

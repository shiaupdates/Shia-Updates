import type { CommunityEvent, LanguageCode } from '../types';
import { addDaysToDateStr, formatReadableDate, getTodayDateStr } from './formatters';

export interface FatehaDurationPackage {
  days: number;
  amountInr: number;
  label: string;
  tag?: string;
}

export const FATEHA_BASE_DAILY_RATE_INR = 99;
export const FATEHA_MIN_DAYS = 1;
export const FATEHA_MAX_DAYS = 90;

export const FATEHA_DURATION_PACKAGES: FatehaDurationPackage[] = [
  { days: 1, amountInr: 99, label: '1 Day' },
  { days: 3, amountInr: 199, label: '3 Days', tag: 'Teejah · Popular' },
  { days: 7, amountInr: 349, label: '7 Days', tag: '1 Week' },
  { days: 15, amountInr: 599, label: '15 Days', tag: 'Save ₹886' },
  { days: 30, amountInr: 999, label: '30 Days', tag: '1 Month' },
  { days: 40, amountInr: 1199, label: '40 Days', tag: 'Chaliswan' },
];

export function clampFatehaDays(days: number): number {
  if (!Number.isFinite(days)) return 1;
  return Math.min(FATEHA_MAX_DAYS, Math.max(FATEHA_MIN_DAYS, Math.round(days)));
}

/**
 * Calculates the listing fee in INR for a given number of Fateha display days.
 * Exact package durations use discounted package rates; custom day counts scale monotonically.
 */
export function resolveFatehaPackageFeeInr(rawDays: number): number {
  const days = clampFatehaDays(rawDays);
  const preset = FATEHA_DURATION_PACKAGES.find((p) => p.days === days);
  if (preset) return preset.amountInr;

  if (days === 2) return 159;
  if (days < 7) return 199 + (days - 3) * 40;
  if (days < 15) return 349 + (days - 7) * 32;
  if (days < 30) return 599 + (days - 15) * 28;
  if (days < 40) return 999 + (days - 30) * 20;
  return 1199 + (days - 40) * 20;
}

export function computeFatehaEndDate(startDate: string, days: number): string {
  const safeDays = clampFatehaDays(days);
  return addDaysToDateStr(startDate, safeDays - 1);
}

function diffDaysInclusive(startDate: string, endDate: string): number | null {
  const startMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec((startDate || '').trim());
  const endMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec((endDate || '').trim());
  if (!startMatch || !endMatch) return null;
  const startMs = Date.UTC(
    Number(startMatch[1]),
    Number(startMatch[2]) - 1,
    Number(startMatch[3])
  );
  const endMs = Date.UTC(
    Number(endMatch[1]),
    Number(endMatch[2]) - 1,
    Number(endMatch[3])
  );
  const diff = Math.round((endMs - startMs) / 86400000) + 1;
  return diff >= 1 ? diff : null;
}

export interface FatehaVisibilityInfo {
  totalDays: number | null;
  visibleUntilDate: string | null;
  daysRemaining: number;
  summaryText: string;
}

export function getFatehaVisibilityInfo(
  ev: Pick<CommunityEvent, 'eventDate' | 'endDate' | 'fatehaDays' | 'status'>,
  lang: LanguageCode = 'en',
  todayStr = getTodayDateStr()
): FatehaVisibilityInfo {
  const totalDays =
    typeof ev.fatehaDays === 'number' && Number.isFinite(ev.fatehaDays) && ev.fatehaDays >= 1
      ? Math.round(ev.fatehaDays)
      : ev.endDate && ev.endDate >= ev.eventDate
      ? diffDaysInclusive(ev.eventDate, ev.endDate)
      : null;

  const visibleUntilDate =
    ev.endDate && ev.endDate >= ev.eventDate
      ? ev.endDate
      : totalDays
      ? addDaysToDateStr(ev.eventDate, totalDays - 1)
      : addDaysToDateStr(ev.eventDate, 29);

  const remainingRaw = diffDaysInclusive(todayStr, visibleUntilDate);
  const daysRemaining =
    ev.status === 'completed' || ev.status === 'cancelled' || visibleUntilDate < todayStr
      ? 0
      : remainingRaw ?? 0;

  const dayUnit = totalDays === 1 ? 'Day' : 'Days';
  const untilLabel = formatReadableDate(visibleUntilDate, lang);
  const summaryText = totalDays
    ? `${totalDays} ${dayUnit} · Till ${untilLabel}`
    : `Till ${untilLabel}`;

  return {
    totalDays,
    visibleUntilDate,
    daysRemaining,
    summaryText,
  };
}

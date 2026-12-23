import type {
  BannerStatus,
  BusinessPromotionListing,
  PromotionApprovalStatus,
  PromotionalBanner,
} from '../types';
import { addDaysToDateStr, getTodayDateStr } from './formatters';

export const PROMOTION_BRAND_MAX_LEN = 40;
export const PROMOTION_TAGLINE_MAX_LEN = 60;
export const PROMOTION_PHONE_DIGITS = 10;
export const PROMOTION_LINK_MAX_LEN = 400;
export const PROMOTION_BANNER_MAX_BYTES = 148 * 1024; // WebP < 150 KB
export const PROMOTION_DURATION_OPTIONS = [7, 15, 30] as const;
export type PromotionDurationDays = (typeof PROMOTION_DURATION_OPTIONS)[number];
export const ALL_CITIES_VALUE = 'All cities';

export const SINGLE_CITY_RATES_INR: Record<PromotionDurationDays, number> = {
  7: 799,
  15: 1499,
  30: 2499,
};

export const ALL_CITIES_RATES_INR: Record<PromotionDurationDays, number> = {
  7: 1799,
  15: 3299,
  30: 5499,
};

export function isAllCitiesValue(city: string | undefined | null): boolean {
  const normalized = (city || '').trim().toLowerCase();
  return normalized === 'all cities' || normalized === 'all';
}

export function normalizeDurationOption(days: number | undefined | null): PromotionDurationDays {
  if (days === 7 || days === 15 || days === 30) return days;
  if (typeof days === 'number' && Number.isFinite(days)) {
    if (days <= 10) return 7;
    if (days <= 22) return 15;
    return 30;
  }
  return 7;
}

/**
 * Deterministic read-only pricing calculated from duration (7 / 15 / 30 days) and city scope.
 */
export function calculatePromotionPriceInr(durationDays: number, city: string): number {
  const normalizedDays = normalizeDurationOption(durationDays);
  const table = isAllCitiesValue(city) ? ALL_CITIES_RATES_INR : SINGLE_CITY_RATES_INR;
  return table[normalizedDays];
}

export function computePromotionEndDate(startDate: string, durationDays: number): string {
  const cleanStart = /^\d{4}-\d{2}-\d{2}$/.test((startDate || '').trim())
    ? startDate.trim()
    : getTodayDateStr();
  const safeDays = Math.max(1, Math.round(durationDays || 7));
  return addDaysToDateStr(cleanStart, safeDays - 1);
}

/**
 * Strict HTTPS-only validator for promotion destination links.
 * Allows valid https:// websites, Instagram, Facebook, or WhatsApp links.
 */
export function sanitizeHttpsPromotionUrl(raw: string | undefined | null): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;

  // Reject any explicit non-HTTPS scheme (including http://, javascript:, data:, etc.)
  if (/^[a-zA-Z][a-zA-Z\d+\-.]*:/.test(trimmed) && !/^https:\/\//i.test(trimmed)) {
    return null;
  }

  // Reject relative or protocol-relative paths
  if (trimmed.startsWith('/')) {
    return null;
  }

  // Require https:// scheme explicitly
  if (!/^https:\/\//i.test(trimmed)) {
    return null;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || !parsed.hostname.includes('.')) return null;
    const normalized = parsed.toString();
    return normalized.length <= PROMOTION_LINK_MAX_LEN ? normalized : null;
  } catch {
    return null;
  }
}

export function normalizePhone10Digits(raw: string | undefined | null): string {
  return (raw || '').replace(/\D/g, '').slice(0, PROMOTION_PHONE_DIGITS);
}

export function isValidPhone10Digits(raw: string | undefined | null): boolean {
  const digits = (raw || '').replace(/\D/g, '');
  return /^\d{10}$/.test(digits);
}

export function isValidYyyyMmDdDate(val: string | undefined | null): boolean {
  return typeof val === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(val.trim());
}

/**
 * Returns true when a promotion/banner end date has strictly passed (before today in IST).
 */
export function isPromotionExpired(
  endDate: string | undefined | null,
  todayStr: string = getTodayDateStr()
): boolean {
  if (!isValidYyyyMmDdDate(endDate)) return false;
  return endDate!.trim() < todayStr;
}

/**
 * Computes effective BannerStatus from stored status + endDate.
 * Any banner whose end date has passed shows as 'expired' (unless rejected).
 */
export function getEffectiveBannerStatus(
  banner: Pick<PromotionalBanner, 'status' | 'endDate'>,
  todayStr: string = getTodayDateStr()
): BannerStatus {
  if (banner.status === 'rejected') return 'rejected';
  if (banner.status === 'expired') return 'expired';
  if (isPromotionExpired(banner.endDate, todayStr)) return 'expired';
  return banner.status;
}

/**
 * Computes effective BusinessPromotionListing status from stored approvalStatus + endDate.
 */
export function getEffectivePromotionStatus(
  promo: Pick<BusinessPromotionListing, 'approvalStatus' | 'endDate'>,
  todayStr: string = getTodayDateStr()
): PromotionApprovalStatus {
  if (promo.approvalStatus === 'rejected') return 'rejected';
  if (promo.approvalStatus === 'expired') return 'expired';
  if (isPromotionExpired(promo.endDate, todayStr)) return 'expired';
  return promo.approvalStatus;
}

/**
 * Safe non-destructive migration helper: maps legacy headline (`title`) to Brand name
 * when `businessName` is empty.
 */
export function resolveBannerBrandName(
  banner: Pick<PromotionalBanner, 'businessName' | 'title'>
): string {
  const raw = (banner.businessName || '').trim() || (banner.title || '').trim();
  return raw.slice(0, PROMOTION_BRAND_MAX_LEN);
}

/**
 * Uses new `tagline` if set, else falls back cleanly to legacy `subtitle` (trimmed to 60 chars, 1 line).
 */
export function resolveBannerTagline(
  banner: Pick<PromotionalBanner, 'tagline' | 'subtitle'>
): string {
  const raw = (banner.tagline ?? banner.subtitle ?? '').replace(/\s+/g, ' ').trim();
  return raw.slice(0, PROMOTION_TAGLINE_MAX_LEN);
}

export function resolveBannerImageSrc(
  banner: Pick<PromotionalBanner, 'imageUrl' | 'mobileImageUrl'>
): string {
  return (banner.mobileImageUrl || banner.imageUrl || '').trim();
}

export function resolvePromotionBrandName(
  promo: Pick<BusinessPromotionListing, 'businessName' | 'title'>
): string {
  const raw = (promo.businessName || '').trim() || (promo.title || '').trim();
  return raw.slice(0, PROMOTION_BRAND_MAX_LEN);
}

export function resolvePromotionTagline(
  promo: Pick<BusinessPromotionListing, 'tagline' | 'description'>
): string {
  const raw = (promo.tagline ?? '').replace(/\s+/g, ' ').trim();
  return raw.slice(0, PROMOTION_TAGLINE_MAX_LEN);
}

export function resolvePromotionImageSrc(
  promo: Pick<BusinessPromotionListing, 'imageUrl' | 'bannerUrls'>
): string {
  return (promo.imageUrl || promo.bannerUrls?.[0] || '').trim();
}

export function resolvePromotionCity(
  promo: Pick<BusinessPromotionListing, 'city' | 'country'>
): string {
  return (promo.city || '').trim() || ALL_CITIES_VALUE;
}

/**
 * Single source of truth determining if a banner may be rendered on Home.
 */
export function isBannerLiveOnHome(
  banner: PromotionalBanner,
  selectedCity: string,
  todayStr: string = getTodayDateStr()
): boolean {
  const effectiveStatus = getEffectiveBannerStatus(banner, todayStr);
  if (effectiveStatus !== 'active') return false;
  if (banner.placement !== 'home_carousel') return false;
  if (isPromotionExpired(banner.endDate, todayStr)) return false;
  if (banner.startDate && isValidYyyyMmDdDate(banner.startDate) && banner.startDate > todayStr) {
    return false;
  }
  if (!banner.city || isAllCitiesValue(banner.city)) return true;
  return banner.city.trim().toLowerCase() === (selectedCity || '').trim().toLowerCase();
}

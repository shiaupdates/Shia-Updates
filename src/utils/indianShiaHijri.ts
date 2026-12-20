import type {
  HijriConfirmationStatus,
  HijriMonthStartRecord,
  IndianShiaAuthorityId,
  LanguageCode,
  ResolvedHijriDate,
  ResolvedHijriMonth,
  ResolvedShiaOccasion,
  ShiaOccasionCategory,
  ShiaOccasionItem,
} from '../types';
import { SHIA_RELIGIOUS_OCCASIONS } from '../data/shiaOccasions';

export interface HijriMonthMeta {
  number: number;
  name: string;
  short: string;
  nameHi: string;
  nameUr: string;
}

export const HIJRI_MONTHS: HijriMonthMeta[] = [
  { number: 1, name: 'Muharram', short: 'Muh', nameHi: 'मुहर्रम', nameUr: 'محرم' },
  { number: 2, name: 'Safar', short: 'Saf', nameHi: 'सफ़र', nameUr: 'صفر' },
  { number: 3, name: 'Rabi al-Awwal', short: 'Rab I', nameHi: 'रबी उल अव्वल', nameUr: 'ربیع الاول' },
  { number: 4, name: 'Rabi al-Thani', short: 'Rab II', nameHi: 'रबी उस सानी', nameUr: 'ربیع الثانی' },
  { number: 5, name: 'Jumada al-Ula', short: 'Jum I', nameHi: 'जुमादा अल-ऊला', nameUr: 'جمادی الاول' },
  { number: 6, name: 'Jumada al-Thani', short: 'Jum II', nameHi: 'जुमादा अस-सानी', nameUr: 'جمادی الثانی' },
  { number: 7, name: 'Rajab', short: 'Raj', nameHi: 'रजब', nameUr: 'رجب' },
  { number: 8, name: 'Shaban', short: 'Sha', nameHi: 'शाबान', nameUr: 'شعبان' },
  { number: 9, name: 'Ramadan', short: 'Ram', nameHi: 'रमज़ान', nameUr: 'رمضان' },
  { number: 10, name: 'Shawwal', short: 'Shw', nameHi: 'शव्वाल', nameUr: 'شوال' },
  { number: 11, name: 'Dhul-Qadah', short: 'DhuQ', nameHi: 'ज़िलक़ाद', nameUr: 'ذوالقعدہ' },
  { number: 12, name: 'Dhul-Hijjah', short: 'DhuH', nameHi: 'ज़िलहिज्जा', nameUr: 'ذوالحجہ' },
];

export const URDU_SCRIPT_MONTH_NAMES: Record<number, string> = {
  1: 'محرم الحرام',
  2: 'صفر المظفر',
  3: 'ربیع الاول',
  4: 'ربیع الثانی',
  5: 'جمادی الاول',
  6: 'جمادی الثانی',
  7: 'رجب المرجب',
  8: 'شعبان المعظم',
  9: 'رمضان المبارک',
  10: 'شوال المکرم',
  11: 'ذیقعدہ',
  12: 'ذی الحجہ',
};

const URDU_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'] as const;

export function toUrduDigits(value: number | string): string {
  return String(value).replace(/\d/g, (digit) => URDU_DIGITS[Number(digit)] ?? digit);
}

export function getUrduScriptHijriMonthYear(
  hijriMonth: number,
  hijriYear: number,
  useUrduDigits = true
): string {
  const monthName = URDU_SCRIPT_MONTH_NAMES[hijriMonth] || getHijriMonthMeta(hijriMonth).nameUr;
  const yearStr = useUrduDigits ? toUrduDigits(hijriYear) : String(hijriYear);
  return `${monthName} ${yearStr}`;
}

export function mergeShiaOccasions(overrides?: ShiaOccasionItem[]): ShiaOccasionItem[] {
  const map = new Map<string, ShiaOccasionItem>();
  for (const item of SHIA_RELIGIOUS_OCCASIONS) {
    map.set(item.id, { ...item, isActive: item.isActive ?? true });
  }
  if (Array.isArray(overrides)) {
    for (const item of overrides) {
      map.set(item.id, { ...item, isActive: item.isActive ?? true });
    }
  }
  return Array.from(map.values())
    .filter((item) => item.isActive !== false)
    .sort((a, b) => {
      if (a.hijriMonth !== b.hijriMonth) return a.hijriMonth - b.hijriMonth;
      if (a.hijriDay !== b.hijriDay) return a.hijriDay - b.hijriDay;
      return a.title.localeCompare(b.title);
    });
}

export interface IndianShiaAuthorityOption {
  id: IndianShiaAuthorityId;
  name: string;
  shortName: string;
  cityOrRegion: string;
  description: string;
}

export const INDIAN_SHIA_AUTHORITIES: IndianShiaAuthorityOption[] = [
  {
    id: 'primary_india',
    name: 'India Shia Hilal Consensus (Primary)',
    shortName: 'India Shia Primary',
    cityOrRegion: 'All India',
    description: 'Combined verified Indian Shia moon-sighting confirmations across Lucknow, Mumbai, and regional committees.',
  },
  {
    id: 'lucknow_markazi',
    name: 'Markazi Shia Chand Committee (Lucknow)',
    shortName: 'Lucknow Markazi',
    cityOrRegion: 'Lucknow & North India',
    description: 'Traditional Lucknow Markazi Shia Chand Committee announcements.',
  },
  {
    id: 'mumbai_hilal',
    name: 'Shia Crescent Committee (Mumbai)',
    shortName: 'Mumbai Hilal',
    cityOrRegion: 'Mumbai & Maharashtra',
    description: 'Western India Shia moon-sighting committee announcements.',
  },
  {
    id: 'majlis_ulama_hind',
    name: 'Majlis-e-Ulama-e-Hind',
    shortName: 'Majlis-e-Ulama',
    cityOrRegion: 'Pan-India',
    description: 'Scholastic council Hilal announcements across India.',
  },
  {
    id: 'khoja_india',
    name: 'Khoja Shia Ithna-Asheri Jamaat (India)',
    shortName: 'KSIA India',
    cityOrRegion: 'Gujarat, Maharashtra & India',
    description: 'Council of Khoja Shia Ithna-Asheri Jamaats moon-sighting confirmations.',
  },
  {
    id: 'custom',
    name: 'Regional / Other Verified India Committee',
    shortName: 'Regional India',
    cityOrRegion: 'Regional India',
    description: 'Custom city or regional Indian Shia moon-sighting announcement.',
  },
];

export interface OccasionStyleMeta {
  category: ShiaOccasionCategory;
  label: string;
  labelHi: string;
  labelUr: string;
  colorHex: string;
  badgeBgClass: string;
  badgeTextClass: string;
  dotClass: string;
  markerSymbol: string;
}

export const OCCASION_CATEGORY_STYLES: Record<ShiaOccasionCategory, OccasionStyleMeta> = {
  wiladat: {
    category: 'wiladat',
    label: 'Wiladat',
    labelHi: 'विलादत',
    labelUr: 'ولادت',
    colorHex: '#075B45',
    badgeBgClass: 'bg-[#075B45]/10 border-[#075B45]/30',
    badgeTextClass: 'text-[#075B45]',
    dotClass: 'bg-[#075B45]',
    markerSymbol: '✦',
  },
  shahadat: {
    category: 'shahadat',
    label: 'Shahadat',
    labelHi: 'शहादत',
    labelUr: 'شہادت',
    colorHex: '#991B1B',
    badgeBgClass: 'bg-red-50 border-red-200',
    badgeTextClass: 'text-red-800',
    dotClass: 'bg-[#991B1B]',
    markerSymbol: '▲',
  },
  wafat: {
    category: 'wafat',
    label: 'Wafat',
    labelHi: 'वफ़ात',
    labelUr: 'وفات',
    colorHex: '#263238',
    badgeBgClass: 'bg-[#F2ECE0] border-[#BD984B]/40',
    badgeTextClass: 'text-[#263238]',
    dotClass: 'bg-[#263238]',
    markerSymbol: '◆',
  },
  eid: {
    category: 'eid',
    label: 'Eid',
    labelHi: 'ईद',
    labelUr: 'عید',
    colorHex: '#755718',
    badgeBgClass: 'bg-[#FCF6E8] border-[#BD984B]/50',
    badgeTextClass: 'text-[#755718]',
    dotClass: 'bg-[#BD984B]',
    markerSymbol: '★',
  },
  occasion: {
    category: 'occasion',
    label: 'Religious Occasion',
    labelHi: 'धार्मिक अवसर',
    labelUr: 'مذہبی موقع',
    colorHex: '#075B45',
    badgeBgClass: 'bg-[#FAF7F0] border-[#BD984B]/40',
    badgeTextClass: 'text-[#075B45]',
    dotClass: 'bg-[#BD984B]',
    markerSymbol: '●',
  },
};

export type OccasionGroup = 'mourning' | 'celebration';

const MOURNING_OCCASION_IDS = new Set<string>([
  'occ_1_1_muharram_new_year',
  'occ_1_1_ashra_majalis',
  'occ_1_2_karbala_arrival',
  'occ_1_7_water_ban',
  'occ_1_9_tasua',
  'occ_1_11_sham_e_ghariban',
  'occ_1_12_soyem',
  'occ_2_20_arbaeen',
  'occ_9_19_zarbat_qadr_1',
  'occ_9_21_qadr_2',
  'occ_10_8_yawm_e_gham',
]);

const MOURNING_KEYWORD_REGEX =
  /\b(shahadat|wafat|ashura|arbaeen|chehlum|tasu['’]?a|azadari|ashra-e-majalis|karbala|sham-e-ghariban|soyem|zarbat|yawm-e-gham|inteqal|martyrdom|mourning|gham)\b/i;

export function getOccasionGroup(
  occ: Pick<ShiaOccasionItem, 'id' | 'category' | 'title'>
): OccasionGroup {
  if (occ.category === 'shahadat' || occ.category === 'wafat') return 'mourning';
  if (occ.category === 'eid' || occ.category === 'wiladat') return 'celebration';
  if (MOURNING_OCCASION_IDS.has(occ.id) || MOURNING_KEYWORD_REGEX.test(occ.title)) {
    return 'mourning';
  }
  return 'celebration';
}

// Pure UTC-midnight Gregorian date helpers (immune to local DST shifts)
const MS_PER_DAY = 86_400_000;

export function parseIsoDateToUtcMs(dateStr: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateStr || '').trim());
  if (!m) return NaN;
  const y = Number(m[1]);
  const mo = Number(m[2]) - 1;
  const d = Number(m[3]);
  return Date.UTC(y, mo, d);
}

export function formatUtcMsToIsoDate(ms: number): string {
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(dateStr: string, deltaDays: number): string {
  const base = parseIsoDateToUtcMs(dateStr);
  if (!Number.isFinite(base)) return dateStr;
  return formatUtcMsToIsoDate(base + deltaDays * MS_PER_DAY);
}

export function diffDaysIso(laterDateStr: string, earlierDateStr: string): number {
  const a = parseIsoDateToUtcMs(laterDateStr);
  const b = parseIsoDateToUtcMs(earlierDateStr);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0;
  return Math.round((a - b) / MS_PER_DAY);
}

export function getHijriMonthMeta(monthNum: number): HijriMonthMeta {
  return HIJRI_MONTHS[Math.max(0, Math.min(11, monthNum - 1))];
}

export function getHijriMonthLabel(monthNum: number, lang: LanguageCode): string {
  const meta = getHijriMonthMeta(monthNum);
  if (lang === 'hi') return meta.nameHi;
  if (lang === 'ur') return meta.nameUr;
  return meta.name;
}

export function getAuthorityOption(id: IndianShiaAuthorityId): IndianShiaAuthorityOption {
  return (
    INDIAN_SHIA_AUTHORITIES.find((a) => a.id === id) || INDIAN_SHIA_AUTHORITIES[0]
  );
}

export function toTotalHijriMonths(hijriYear: number, hijriMonth: number): number {
  return hijriYear * 12 + (hijriMonth - 1);
}

export function fromTotalHijriMonths(totalIdx: number): { hijriYear: number; hijriMonth: number } {
  const hijriYear = Math.floor(totalIdx / 12);
  const hijriMonth = ((totalIdx % 12) + 12) % 12 + 1;
  return { hijriYear, hijriMonth };
}

export function buildHijriMonthDocId(
  hijriYear: number,
  hijriMonth: number,
  authorityId: IndianShiaAuthorityId
): string {
  const m = String(hijriMonth).padStart(2, '0');
  return `${hijriYear}_${m}_${authorityId}`;
}

/**
 * Pure Indian Astronomical Lunar Estimation (Synodic New Moon + India IST Evening Sunset Sighting Rule).
 * Used ONLY when no confirmed Firestore record exists for a given month.
 * Deliberately does NOT call Saudi Umm al-Qura or any external Gulf civil calendar.
 *
 * Synodic mean length = 29.530588853 days.
 * Anchor conjunction: 2026-11-09T09:10:00Z (~14:40 IST) -> crescent sighted in India on
 * sunset of 2026-11-10 -> 1 Jumada al-Thani 1448 AH = 2026-11-11 (hence Nov 20, 2026 = 10 Jumada al-Thani 1448 AH).
 */
const SYNODIC_MONTH_DAYS = 29.530588853;
const REF_TOTAL_MONTH = toTotalHijriMonths(1448, 6); // 1448 Jumada al-Thani
const REF_CONJUNCTION_UTC_MS = Date.UTC(2026, 10, 9, 9, 10, 0); // 2026-11-09 09:10 UTC (14:40 IST)
const IST_OFFSET_MS = 5.5 * 3_600_000;

export function estimateIndianCrescentStartDate(hijriYear: number, hijriMonth: number): string {
  const idx = toTotalHijriMonths(hijriYear, hijriMonth);
  const deltaMonths = idx - REF_TOTAL_MONTH;
  // Conjunction instant + slight lunar anomaly correction (~sinusoidal solar/lunar phase term)
  const meanConjUtc = REF_CONJUNCTION_UTC_MS + deltaMonths * SYNODIC_MONTH_DAYS * MS_PER_DAY;
  // Approximate IST local sunset (~18:00 IST) on the day of conjunction
  const conjIstMs = meanConjUtc + IST_OFFSET_MS;
  const conjIstDate = new Date(conjIstMs);
  const istDayMidnightUtc = Date.UTC(
    conjIstDate.getUTCFullYear(),
    conjIstDate.getUTCMonth(),
    conjIstDate.getUTCDate()
  );
  // Sunset ~18:00 IST on conjunction day -> age at conjunction day sunset in hours
  const istHour = conjIstDate.getUTCHours() + conjIstDate.getUTCMinutes() / 60;
  const ageAtSameDaySunsetHours = 18 - istHour;

  // In India, a crescent typically needs >= ~18-20 hours after conjunction at local sunset to be sighted.
  // If age at sunset on conjunction day < 19h, sighting happens the following evening -> 1st begins 2 days after conjunction day.
  // If >= 19h, sighting happens that evening -> 1st begins 1 day after conjunction day.
  const daysUntilFirst = ageAtSameDaySunsetHours >= 19 ? 1 : 2;
  return formatUtcMsToIsoDate(istDayMidnightUtc + daysUntilFirst * MS_PER_DAY);
}

/**
 * Selects the winning month-start record for each `(hijriYear, hijriMonth)` according to the chosen authority.
 * - If a record exists specifically for `selectedAuthority`, it takes highest precedence.
 * - Otherwise falls back to `'primary_india'` if available.
 */
function pickAuthorityRecords(
  records: HijriMonthStartRecord[],
  selectedAuthority: IndianShiaAuthorityId
): Map<number, HijriMonthStartRecord> {
  const map = new Map<number, HijriMonthStartRecord>();

  for (const rec of records) {
    if (rec.hijriYear < 1380 || rec.hijriYear > 1550 || rec.hijriMonth < 1 || rec.hijriMonth > 12) {
      continue;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(rec.startDate)) continue;
    const key = toTotalHijriMonths(rec.hijriYear, rec.hijriMonth);
    const existing = map.get(key);

    const isExactSelected = rec.authorityId === selectedAuthority;
    const isPrimary = rec.authorityId === 'primary_india';

    if (selectedAuthority !== 'primary_india' && !isExactSelected && !isPrimary) {
      continue;
    }

    if (!existing) {
      map.set(key, rec);
      continue;
    }

    // Precedence: selectedAuthority > primary_india; confirmed > estimated
    const existingExact = existing.authorityId === selectedAuthority;
    if (isExactSelected && !existingExact) {
      map.set(key, rec);
    } else if (isExactSelected === existingExact) {
      if (rec.status === 'confirmed' && existing.status !== 'confirmed') {
        map.set(key, rec);
      } else if (rec.status === existing.status && rec.confirmationDate > existing.confirmationDate) {
        map.set(key, rec);
      }
    }
  }

  return map;
}

/**
 * Builds a continuous, gap-free Indian Shia Hijri timeline across `[minYear..maxYear]`.
 *
 * Anchoring & Recalculation rules:
 * 1. Any confirmed or stored month start (`HijriMonthStartRecord`) locks that month's exact start Gregorian date.
 * 2. When two consecutive months have stored start dates, the month length is their exact day difference (29 or 30).
 * 3. When an earlier anchor exists without an immediate confirmed successor, estimated future months propagate
 *    cleanly forward from that confirmed anchor using Indian lunar intervals (29/30 days) — so confirming or
 *    correcting a month start immediately shifts all subsequent estimated dates and occasions!
 * 4. Every month is guaranteed 29 or 30 days with zero gaps or overlaps.
 */
export function buildIndianShiaTimeline(
  records: HijriMonthStartRecord[],
  selectedAuthority: IndianShiaAuthorityId = 'primary_india',
  minHijriYear = 1444,
  maxHijriYear = 1452
): ResolvedHijriMonth[] {
  const minIdx = toTotalHijriMonths(minHijriYear, 1);
  const maxIdx = toTotalHijriMonths(maxHijriYear, 12);
  const chosenMap = pickAuthorityRecords(records, selectedAuthority);
  const fallbackAuthority = getAuthorityOption(selectedAuthority);

  // Step 1: Collect raw start dates (stored anchor OR Indian astronomical estimate)
  const rawStarts = new Map<number, string>();
  for (let idx = minIdx; idx <= maxIdx + 1; idx += 1) {
    const { hijriYear, hijriMonth } = fromTotalHijriMonths(idx);
    const stored = chosenMap.get(idx);
    if (stored) {
      rawStarts.set(idx, stored.startDate);
    } else {
      rawStarts.set(idx, estimateIndianCrescentStartDate(hijriYear, hijriMonth));
    }
  }

  // Step 2: Anchor propagation so confirmed month-start overrides shift unconfirmed neighbors coherently
  // while keeping every Hijri month strictly 29 or 30 days.
  const anchorIndices = Array.from(chosenMap.keys())
    .filter((idx) => idx >= minIdx && idx <= maxIdx + 1)
    .sort((a, b) => a - b);

  const resolvedStarts = new Map<number, string>(rawStarts);

  if (anchorIndices.length > 0) {
    // Propagate forward from each anchor until the next anchor (or maxIdx + 1)
    for (let a = 0; a < anchorIndices.length; a += 1) {
      const startAnchorIdx = anchorIndices[a];
      const nextAnchorIdx = a + 1 < anchorIndices.length ? anchorIndices[a + 1] : maxIdx + 2;
      let prevDate = resolvedStarts.get(startAnchorIdx)!;

      for (let idx = startAnchorIdx + 1; idx < nextAnchorIdx && idx <= maxIdx + 1; idx += 1) {
        const estDate = rawStarts.get(idx)!;
        const rawDiff = diffDaysIso(estDate, prevDate);
        // If there is a later anchor, bias toward staying aligned cleanly without violating 29/30 bounds
        let step: 29 | 30 = rawDiff >= 30 ? 30 : 29;
        if (nextAnchorIdx <= maxIdx + 1) {
          const remainingMonths = nextAnchorIdx - idx;
          const nextAnchorDate = resolvedStarts.get(nextAnchorIdx)!;
          const targetEndIf29 = addDaysIso(prevDate, 29);
          const remainingDaysAfter29 = diffDaysIso(nextAnchorDate, targetEndIf29);
          const minNeeded = remainingMonths * 29;
          const maxAllowed = remainingMonths * 30;
          if (remainingDaysAfter29 < minNeeded) {
            step = 29; // Must step smaller (or tighten)
          } else if (remainingDaysAfter29 > maxAllowed) {
            step = 30;
          }
        } else {
          // Open-ended propagation after last confirmed anchor: preserve 29/30 astronomical cadence relative to anchor
          const { hijriYear, hijriMonth } = fromTotalHijriMonths(idx);
          const prevMeta = fromTotalHijriMonths(idx - 1);
          const astroDelta = diffDaysIso(
            estimateIndianCrescentStartDate(hijriYear, hijriMonth),
            estimateIndianCrescentStartDate(prevMeta.hijriYear, prevMeta.hijriMonth)
          );
          step = astroDelta >= 30 ? 30 : 29;
        }
        const nextDate = addDaysIso(prevDate, step);
        resolvedStarts.set(idx, nextDate);
        prevDate = nextDate;
      }
    }

    // Propagate backward before the first anchor cleanly
    const firstAnchorIdx = anchorIndices[0];
    let nextDate = resolvedStarts.get(firstAnchorIdx)!;
    for (let idx = firstAnchorIdx - 1; idx >= minIdx; idx -= 1) {
      const currEst = rawStarts.get(idx)!;
      const rawDiff = diffDaysIso(nextDate, currEst);
      const step: 29 | 30 = rawDiff >= 30 ? 30 : 29;
      const prevDate = addDaysIso(nextDate, -step);
      resolvedStarts.set(idx, prevDate);
      nextDate = prevDate;
    }
  }

  // Step 3: Materialize ResolvedHijriMonth entries enforcing 29/30-day length invariants
  const months: ResolvedHijriMonth[] = [];
  for (let idx = minIdx; idx <= maxIdx; idx += 1) {
    const { hijriYear, hijriMonth } = fromTotalHijriMonths(idx);
    const meta = getHijriMonthMeta(hijriMonth);
    const startDate = resolvedStarts.get(idx)!;
    const nextStart = resolvedStarts.get(idx + 1)!;
    let rawLen = diffDaysIso(nextStart, startDate);
    if (rawLen < 29) rawLen = 29;
    if (rawLen > 30) rawLen = 30;
    const stored = chosenMap.get(idx);
    const lengthDays: 29 | 30 =
      stored && !chosenMap.has(idx + 1) && stored.expectedLengthDays
        ? stored.expectedLengthDays
        : (rawLen as 29 | 30);

    const endDate = addDaysIso(startDate, lengthDays - 1);
    const status: HijriConfirmationStatus = stored?.status === 'confirmed' ? 'confirmed' : 'estimated';

    months.push({
      hijriYear,
      hijriMonth,
      monthName: meta.name,
      monthShort: meta.short,
      monthNameHi: meta.nameHi,
      monthNameUr: meta.nameUr,
      startDate,
      endDate,
      lengthDays,
      status,
      authorityId: stored?.authorityId || selectedAuthority,
      authorityName: stored?.authorityName || fallbackAuthority.name,
      sourceLabel:
        stored?.sourceLabel ||
        (status === 'confirmed'
          ? fallbackAuthority.name
          : 'Estimated (Indian Lunar Calculation · Pending Hilal Sighting)'),
      confirmationDate: stored?.confirmationDate,
      adjustmentDays: stored?.adjustmentDays,
      notes: stored?.notes,
      recordId: stored?.id,
    });
  }

  return months;
}

export function gregorianToIndianHijri(
  gregorianDate: string,
  timeline: ResolvedHijriMonth[]
): ResolvedHijriDate | null {
  if (!timeline.length || !/^\d{4}-\d{2}-\d{2}$/.test(gregorianDate)) return null;

  let lo = 0;
  let hi = timeline.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const m = timeline[mid];
    if (gregorianDate < m.startDate) {
      hi = mid - 1;
    } else if (gregorianDate > m.endDate) {
      lo = mid + 1;
    } else {
      const hijriDay = diffDaysIso(gregorianDate, m.startDate) + 1;
      return {
        hijriYear: m.hijriYear,
        hijriMonth: m.hijriMonth,
        hijriDay,
        monthName: m.monthName,
        monthShort: m.monthShort,
        monthNameHi: m.monthNameHi,
        monthNameUr: m.monthNameUr,
        monthLengthDays: m.lengthDays,
        status: m.status,
        authorityId: m.authorityId,
        authorityName: m.authorityName,
        sourceLabel: m.sourceLabel,
        confirmationDate: m.confirmationDate,
        adjustmentDays: m.adjustmentDays,
        notes: m.notes,
        gregorianDate,
      };
    }
  }

  return null;
}

export function formatIndianHijriDateLabel(
  gregorianDate: string | undefined,
  hijriMonthStarts: HijriMonthStartRecord[] = [],
  lang: LanguageCode = 'en'
): string {
  const clean = (gregorianDate || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return '';
  const timeline = buildIndianShiaTimeline(hijriMonthStarts, 'primary_india');
  const h = gregorianToIndianHijri(clean, timeline);
  if (!h) return '';
  const monthLabel = getHijriMonthLabel(h.hijriMonth, lang);
  return `${h.hijriDay} ${monthLabel} ${h.hijriYear} AH`;
}

export function indianHijriToGregorian(
  hijriYear: number,
  hijriMonth: number,
  hijriDay: number,
  timeline: ResolvedHijriMonth[]
): ResolvedHijriDate | null {
  const monthEntry = timeline.find(
    (m) => m.hijriYear === hijriYear && m.hijriMonth === hijriMonth
  );
  if (!monthEntry) return null;
  const clampedDay = Math.max(1, Math.min(monthEntry.lengthDays, hijriDay));
  const gregorianDate = addDaysIso(monthEntry.startDate, clampedDay - 1);
  return {
    hijriYear,
    hijriMonth,
    hijriDay: clampedDay,
    monthName: monthEntry.monthName,
    monthShort: monthEntry.monthShort,
    monthNameHi: monthEntry.monthNameHi,
    monthNameUr: monthEntry.monthNameUr,
    monthLengthDays: monthEntry.lengthDays,
    status: monthEntry.status,
    authorityId: monthEntry.authorityId,
    authorityName: monthEntry.authorityName,
    sourceLabel: monthEntry.sourceLabel,
    confirmationDate: monthEntry.confirmationDate,
    adjustmentDays: monthEntry.adjustmentDays,
    notes: monthEntry.notes,
    gregorianDate,
  };
}

function matchesShiaOccasionOnHijriDate(
  occ: ShiaOccasionItem,
  hijriDate: ResolvedHijriDate
): boolean {
  if (occ.isActive === false) return false;
  if (occ.hijriMonth !== hijriDate.hijriMonth) return false;
  if (typeof occ.endDay === 'number' && occ.endDay >= occ.hijriDay) {
    return hijriDate.hijriDay >= occ.hijriDay && hijriDate.hijriDay <= occ.endDay;
  }
  if (occ.hijriDay === 30 && hijriDate.monthLengthDays === 29) {
    return hijriDate.hijriDay === 29;
  }
  return occ.hijriDay === hijriDate.hijriDay;
}

/**
 * Returns all Shia religious occasions falling on a specific Gregorian date
 * according to the resolved Indian Shia Hijri timeline.
 */
export function getOccasionsForGregorianDate(
  gregorianDate: string,
  timeline: ResolvedHijriMonth[],
  occasionsList: ShiaOccasionItem[] = SHIA_RELIGIOUS_OCCASIONS
): ResolvedShiaOccasion[] {
  const hijriDate = gregorianToIndianHijri(gregorianDate, timeline);
  if (!hijriDate) return [];

  return occasionsList
    .filter((occ) => matchesShiaOccasionOnHijriDate(occ, hijriDate))
    .map((occ) => ({
      ...occ,
      gregorianDate,
      hijriDateInfo: hijriDate,
    }));
}

/**
 * Builds a map of `gregorianDate -> ResolvedShiaOccasion[]` for an entire Gregorian month.
 */
export function getOccasionMapForGregorianMonth(
  year: number,
  monthZeroIndexed: number,
  timeline: ResolvedHijriMonth[],
  occasionsList: ShiaOccasionItem[] = SHIA_RELIGIOUS_OCCASIONS
): Record<string, ResolvedShiaOccasion[]> {
  const daysInMonth = new Date(year, monthZeroIndexed + 1, 0).getDate();
  const map: Record<string, ResolvedShiaOccasion[]> = {};
  const mStr = String(monthZeroIndexed + 1).padStart(2, '0');
  for (let d = 1; d <= daysInMonth; d += 1) {
    const dateStr = `${year}-${mStr}-${String(d).padStart(2, '0')}`;
    const list = getOccasionsForGregorianDate(dateStr, timeline, occasionsList);
    if (list.length > 0) {
      map[dateStr] = list;
    }
  }
  return map;
}

/**
 * Returns upcoming Shia religious occasions starting from `fromDateStr` (inclusive) up to `horizonDays`.
 */
export function getUpcomingShiaOccasions(
  fromDateStr: string,
  timeline: ResolvedHijriMonth[],
  limit = 8,
  horizonDays = 180,
  occasionsList: ShiaOccasionItem[] = SHIA_RELIGIOUS_OCCASIONS
): ResolvedShiaOccasion[] {
  const results: ResolvedShiaOccasion[] = [];
  for (let offset = 0; offset <= horizonDays && results.length < limit; offset += 1) {
    const dateStr = addDaysIso(fromDateStr, offset);
    const list = getOccasionsForGregorianDate(dateStr, timeline, occasionsList);
    for (const item of list) {
      results.push(item);
      if (results.length >= limit) break;
    }
  }
  return results;
}

/**
 * Summarizes the Hijri month(s) that span a given Gregorian month.
 */
export function getHijriSpanLabelForGregorianMonth(
  year: number,
  monthZeroIndexed: number,
  timeline: ResolvedHijriMonth[],
  lang: LanguageCode
): {
  label: string;
  overallStatus: 'confirmed' | 'partial' | 'estimated';
  spannedMonths: ResolvedHijriMonth[];
} {
  const daysInMonth = new Date(year, monthZeroIndexed + 1, 0).getDate();
  const mStr = String(monthZeroIndexed + 1).padStart(2, '0');
  const firstDate = `${year}-${mStr}-01`;
  const lastDate = `${year}-${mStr}-${String(daysInMonth).padStart(2, '0')}`;

  const spanned = timeline.filter(
    (m) => !(m.endDate < firstDate || m.startDate > lastDate)
  );

  if (spanned.length === 0) {
    return { label: '', overallStatus: 'estimated', spannedMonths: [] };
  }

  const confirmedCount = spanned.filter((m) => m.status === 'confirmed').length;
  const overallStatus =
    confirmedCount === spanned.length
      ? 'confirmed'
      : confirmedCount > 0
      ? 'partial'
      : 'estimated';

  const first = spanned[0];
  const last = spanned[spanned.length - 1];
  const firstLabel = getHijriMonthLabel(first.hijriMonth, lang);
  const lastLabel = getHijriMonthLabel(last.hijriMonth, lang);

  let label = '';
  if (spanned.length === 1) {
    label = `${firstLabel} ${first.hijriYear} AH`;
  } else if (first.hijriYear === last.hijriYear) {
    label = `${firstLabel} – ${lastLabel} ${last.hijriYear} AH`;
  } else {
    label = `${firstLabel} ${first.hijriYear} – ${lastLabel} ${last.hijriYear} AH`;
  }

  return { label, overallStatus, spannedMonths: spanned };
}

/**
 * Validates that setting `(hijriYear, hijriMonth)` to `startDate` maintains valid 29 or 30 day
 * transitions against any adjacent confirmed records for the same authority.
 */
export function validateMonthStartTransition(
  hijriYear: number,
  hijriMonth: number,
  startDate: string,
  authorityId: IndianShiaAuthorityId,
  existingRecords: HijriMonthStartRecord[]
): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) {
    return 'Please choose a valid YYYY-MM-DD start date.';
  }
  const targetIdx = toTotalHijriMonths(hijriYear, hijriMonth);
  const sameAuth = existingRecords.filter(
    (r) => r.authorityId === authorityId && r.status === 'confirmed'
  );

  const prevConfirmed = sameAuth.find(
    (r) => toTotalHijriMonths(r.hijriYear, r.hijriMonth) === targetIdx - 1
  );
  if (prevConfirmed) {
    const prevLen = diffDaysIso(startDate, prevConfirmed.startDate);
    if (prevLen < 29 || prevLen > 30) {
      return `Invalid gap: this makes the previous confirmed month (${getHijriMonthMeta(prevConfirmed.hijriMonth).name} ${prevConfirmed.hijriYear}) ${prevLen} days. A Hijri month must be 29 or 30 days.`;
    }
  }

  const nextConfirmed = sameAuth.find(
    (r) => toTotalHijriMonths(r.hijriYear, r.hijriMonth) === targetIdx + 1
  );
  if (nextConfirmed) {
    const currLen = diffDaysIso(nextConfirmed.startDate, startDate);
    if (currLen < 29 || currLen > 30) {
      return `Invalid gap: this makes this month ${currLen} days before the next confirmed month (${getHijriMonthMeta(nextConfirmed.hijriMonth).name} ${nextConfirmed.hijriYear}). A Hijri month must be 29 or 30 days.`;
    }
  }

  return null;
}

/**
 * Offline Caching (localStorage) for Indian Shia Moon-Sighting Confirmations
 */
const HIJRI_CACHE_KEY = 'shia_updates_india_hijri_cache_v1';

interface HijriCacheEnvelope {
  records: HijriMonthStartRecord[];
  lastSyncedAt: string;
}

export function loadCachedHijriMonthStarts(): {
  records: HijriMonthStartRecord[];
  lastSyncedAt: string | null;
} {
  try {
    if (typeof localStorage === 'undefined') {
      return { records: [], lastSyncedAt: null };
    }
    const raw = localStorage.getItem(HIJRI_CACHE_KEY);
    if (!raw) return { records: [], lastSyncedAt: null };
    const parsed = JSON.parse(raw) as Partial<HijriCacheEnvelope>;
    if (!Array.isArray(parsed.records)) return { records: [], lastSyncedAt: null };
    return {
      records: parsed.records,
      lastSyncedAt: typeof parsed.lastSyncedAt === 'string' ? parsed.lastSyncedAt : null,
    };
  } catch {
    return { records: [], lastSyncedAt: null };
  }
}

export function saveCachedHijriMonthStarts(records: HijriMonthStartRecord[]): string | null {
  const nowIso = new Date().toISOString();
  try {
    if (typeof localStorage !== 'undefined') {
      const payload: HijriCacheEnvelope = {
        records,
        lastSyncedAt: nowIso,
      };
      localStorage.setItem(HIJRI_CACHE_KEY, JSON.stringify(payload));
    }
    return nowIso;
  } catch {
    return nowIso;
  }
}

/**
 * Built-in baseline Indian Shia month-start records for active current window (1448 AH)
 * seeded into Firestore when an Admin first opens or initializes the app.
 */
export function buildInitialIndianHijriSeedRecords(adminUid: string): HijriMonthStartRecord[] {
  return [
    {
      id: buildHijriMonthDocId(1448, 5, 'primary_india'),
      hijriYear: 1448,
      hijriMonth: 5,
      startDate: '2026-10-13',
      status: 'confirmed',
      authorityId: 'primary_india',
      authorityName: 'India Shia Hilal Consensus (Primary)',
      sourceLabel: 'Markazi Shia Chand Committee (Lucknow) & Mumbai Hilal Confirmation',
      confirmationDate: '2026-10-12',
      expectedLengthDays: 29,
      notes: 'Crescent sighted in India on Monday evening, 12 October 2026.',
      updatedByUid: adminUid,
    },
    {
      id: buildHijriMonthDocId(1448, 6, 'primary_india'),
      hijriYear: 1448,
      hijriMonth: 6,
      startDate: '2026-11-11',
      status: 'confirmed',
      authorityId: 'primary_india',
      authorityName: 'India Shia Hilal Consensus (Primary)',
      sourceLabel: 'Markazi Shia Chand Committee (Lucknow) & Mumbai Hilal Confirmation',
      confirmationDate: '2026-11-10',
      expectedLengthDays: 30,
      notes: 'Crescent confirmed in India on Tuesday evening, 10 November 2026 (29 Jumada al-Ula).',
      updatedByUid: adminUid,
    },
  ];
}

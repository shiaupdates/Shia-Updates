import type {
  CommunityEvent,
  EventCategory,
  InteqalAnnouncement,
  LanguageCode,
} from '../types';
import {
  getCategoryLabel,
  getEffectiveEventEndDate,
  isEventOnDate,
  isPastEvent,
} from './formatters';
import {
  extractEventDeceasedInfo,
  extractInteqalDeceasedInfo,
  getDeceasedRequirementMode,
  hasSavedDeceasedDetails,
} from './deceasedPerson';
import { isInteqalPubliclyActive } from './inteqalExpiry';
import { getEventSubcategoryLabel, isEsalESawabCategoryLike } from './categoryMigration';
import { isEventEnded, isEventPubliclyActive } from './eventExpiry';

export type SearchTimeScope = 'today' | 'upcoming' | 'all';
export type SearchFilterDateMode = 'today' | 'upcoming' | 'all' | 'custom';

const PLUS_CODE_RE = /\b[23456789CFGHJMPQRVWX]{4,8}\+[23456789CFGHJMPQRVWX]{2,4}\b/gi;
const PIN_CODE_RE = /\b\d{6}\b/g;

export function normalizeSearchText(value?: string | null): string {
  if (!value) return '';
  return String(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function canonicalizeSearchText(value?: string | null): string {
  let text = normalizeSearchText(value);
  if (!text) return '';
  text = text
    .replace(/\b(isale|isaleh|eesal|esale|isal)\b/g, 'esal')
    .replace(/\b(sawab|sawaab)\b/g, 'sawab')
    .replace(/\b(chaliswa|chaliswan|chaaliswan|chehlum|chahallum)\b/g, 'chaliswa')
    .replace(/\b(shab\s*e\s*dari|shabbedari|shabedari)\b/g, 'shabbedari')
    .replace(/\b(inteqal|intaqal|intikal|funeral|janaza)\b/g, 'inteqal')
    .replace(/\b(fateha|fatiha|fatihah)\b/g, 'fateha')
    .replace(/\b(iftaar|iftar)\b/g, 'iftaar')
    .replace(/\b(ramazan|ramzan|ramadan)\b/g, 'ramzan')
    .replace(/\b(jashan|jashn|mehfil|mahfil)\b/g, 'mehfil')
    .replace(/\b(barsi|barsee)\b/g, 'barsi')
    .replace(/\b(teejah|teeja)\b/g, 'teejah');
  return text;
}

function boundedLevenshtein(a: string, b: string, maxDist: number): number {
  const lenA = a.length;
  const lenB = b.length;
  if (Math.abs(lenA - lenB) > maxDist) return maxDist + 1;
  if (a === b) return 0;

  let prev = new Array<number>(lenB + 1);
  let curr = new Array<number>(lenB + 1);
  for (let j = 0; j <= lenB; j++) prev[j] = j;

  for (let i = 1; i <= lenA; i++) {
    curr[0] = i;
    let rowMin = curr[0];
    for (let j = 1; j <= lenB; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      if (curr[j] < rowMin) rowMin = curr[j];
    }
    if (rowMin > maxDist) return maxDist + 1;
    [prev, curr] = [curr, prev];
  }
  return prev[lenB];
}

function matchesToken(
  haystackJoined: string,
  haystackTokens: string[],
  rawToken: string
): boolean {
  const token = canonicalizeSearchText(rawToken);
  if (!token) return true;
  if (haystackJoined.includes(token)) return true;

  if (token.length < 4) return false;
  const maxEdits = token.length >= 7 ? 2 : 1;
  return haystackTokens.some((word) => {
    if (word.startsWith(token) || token.startsWith(word)) return true;
    return boundedLevenshtein(word, token, maxEdits) <= maxEdits;
  });
}

function buildHaystackFromParts(parts: Array<string | undefined | null>): {
  joined: string;
  tokens: string[];
} {
  const rawJoined = parts.filter(Boolean).map((p) => canonicalizeSearchText(p)).filter(Boolean).join(' ');
  const tokens = rawJoined ? Array.from(new Set(rawJoined.split(' ').filter(Boolean))) : [];
  return { joined: rawJoined, tokens };
}

export function isDeceasedApplicableForDisplay(
  ev: Pick<
    CommunityEvent,
    | 'categoryId'
    | 'categoryName'
    | 'subcategory'
    | 'deceasedName'
    | 'deceasedFatherName'
    | 'deceasedGender'
    | 'deceasedPhoto'
    | 'fatherName'
  >,
  category?: Pick<EventCategory, 'id' | 'name'> | null
): boolean {
  const catName = (category?.name || ev.categoryName || '').trim().toLowerCase();
  // Never show/force deceased-person info onto unrelated celebrations/general Aamal
  if (
    ev.categoryId === 'cat_jashan' ||
    catName === 'mehfil' ||
    catName === 'jashan' ||
    catName === 'jashn'
  ) {
    return false;
  }
  const mode = getDeceasedRequirementMode({
    category: category || { id: ev.categoryId, name: ev.categoryName },
    subcategory: ev.subcategory,
  });
  if (mode === 'always' || mode === 'conditional') {
    return hasSavedDeceasedDetails(ev);
  }
  return false;
}

export function matchesEventSearchQuery(
  ev: CommunityEvent,
  category: EventCategory | undefined,
  rawQuery: string,
  _lang: LanguageCode
): boolean {
  const q = canonicalizeSearchText(rawQuery);
  if (!q) return true;
  const queryTokens = q.split(' ').filter(Boolean);
  if (queryTokens.length === 0) return true;

  const deceasedInfo = extractEventDeceasedInfo(ev, 'en');
  const includeDeceased = isDeceasedApplicableForDisplay(ev, category);

  const { joined, tokens } = buildHaystackFromParts([
    ev.title,
    ev.categoryName,
    getCategoryLabel(category, 'en'),
    getCategoryLabel(category, 'hi'),
    getCategoryLabel(category, 'ur'),
    ev.subcategory,
    ev.subcategoryCustomName,
    includeDeceased ? deceasedInfo.name : undefined,
    includeDeceased ? deceasedInfo.fatherName : undefined,
    ev.organizerName,
    ev.city,
    ev.address,
    ev.venueName,
  ]);

  return queryTokens.every((tok) => matchesToken(joined, tokens, tok));
}

export function matchesInteqalSearchQuery(
  item: InteqalAnnouncement,
  category: EventCategory | undefined,
  rawQuery: string
): boolean {
  const q = canonicalizeSearchText(rawQuery);
  if (!q) return true;
  const queryTokens = q.split(' ').filter(Boolean);
  if (queryTokens.length === 0) return true;

  const deceasedInfo = extractInteqalDeceasedInfo(item, 'en');
  const { joined, tokens } = buildHaystackFromParts([
    deceasedInfo.name || item.deceasedName,
    deceasedInfo.fatherName || item.fatherName,
    item.applicantName,
    item.city,
    item.graveyardLocation,
    item.graveyardName,
    'Inteqal',
    'Funeral',
    getCategoryLabel(category, 'en'),
    getCategoryLabel(category, 'hi'),
    getCategoryLabel(category, 'ur'),
  ]);

  return queryTokens.every((tok) => matchesToken(joined, tokens, tok));
}

export function extractAreaLabel(
  venueName?: string,
  address?: string,
  city?: string
): string {
  const cleanCity = (city || '').trim();
  const cleanVenue = (venueName || '').trim();
  const cleanAddr = (address || '')
    .replace(PLUS_CODE_RE, '')
    .replace(PIN_CODE_RE, '')
    .replace(/\bIndia\b/gi, '')
    .trim();

  if (cleanAddr) {
    const parts = cleanAddr
      .split(',')
      .map((s) => s.trim())
      .filter(
        (s) =>
          s.length >= 2 &&
          s.toLowerCase() !== cleanCity.toLowerCase() &&
          !/^(maharashtra|gujarat|telangana|uttar pradesh|karnataka|tamil nadu|delhi|ncr)$/i.test(s)
      );
    if (parts.length > 0) {
      // Pick the most informative locality segment (prefer second-to-last if multiple parts, else first)
      const area = parts.length >= 2 ? parts[parts.length - 1] : parts[0];
      if (area && area.toLowerCase() !== cleanVenue.toLowerCase()) {
        return area;
      }
    }
  }
  return cleanVenue;
}

export function formatConciseLocation(
  venueName?: string,
  address?: string,
  city?: string
): string {
  const cleanCity = (city || '').trim();
  const cleanVenue = (venueName || '').trim();
  const area = extractAreaLabel(venueName, address, city);

  const primary = cleanVenue || area;
  if (primary && cleanCity) {
    if (primary.toLowerCase().includes(cleanCity.toLowerCase())) {
      return primary;
    }
    if (
      area &&
      cleanVenue &&
      area.toLowerCase() !== cleanVenue.toLowerCase() &&
      !cleanVenue.toLowerCase().includes(area.toLowerCase()) &&
      `${cleanVenue}, ${area}`.length <= 42
    ) {
      return `${cleanVenue}, ${area}, ${cleanCity}`;
    }
    return `${primary}, ${cleanCity}`;
  }
  return primary || cleanCity;
}

export function extractUniqueAreas(
  events: CommunityEvent[],
  inteqalItems: InteqalAnnouncement[],
  selectedCity: string
): string[] {
  const areaSet = new Map<string, string>();
  const cityFilterNorm = selectedCity && selectedCity !== 'all' ? selectedCity.trim().toLowerCase() : '';

  for (const ev of events) {
    if (cityFilterNorm && (ev.city || '').trim().toLowerCase() !== cityFilterNorm) continue;
    const area = extractAreaLabel(ev.venueName, ev.address, ev.city);
    if (area && area.length >= 2) {
      const key = area.toLowerCase();
      if (!areaSet.has(key)) areaSet.set(key, area);
    }
  }
  for (const item of inteqalItems) {
    if (cityFilterNorm && (item.city || '').trim().toLowerCase() !== cityFilterNorm) continue;
    const area = extractAreaLabel(item.graveyardName, item.graveyardLocation, item.city);
    if (area && area.length >= 2) {
      const key = area.toLowerCase();
      if (!areaSet.has(key)) areaSet.set(key, area);
    }
  }
  return Array.from(areaSet.values()).sort((a, b) => a.localeCompare(b));
}

export interface SearchSuggestionItem {
  text: string;
  kind: 'event' | 'deceased' | 'category' | 'location' | 'organizer';
}

export function buildSearchSuggestions(
  events: CommunityEvent[],
  inteqalItems: InteqalAnnouncement[],
  categories: EventCategory[],
  rawQuery: string,
  lang: LanguageCode,
  limit = 6
): SearchSuggestionItem[] {
  const qNorm = canonicalizeSearchText(rawQuery);
  if (!qNorm) return [];

  const candidates = new Map<string, SearchSuggestionItem & { score: number }>();

  const registerCandidate = (
    rawText: string | undefined,
    kind: SearchSuggestionItem['kind']
  ) => {
    const clean = (rawText || '').trim();
    if (clean.length < 2) return;
    const cNorm = canonicalizeSearchText(clean);
    if (!cNorm) return;

    let score = 0;
    if (cNorm === qNorm) score = 100;
    else if (cNorm.startsWith(qNorm)) score = 80;
    else if (cNorm.includes(qNorm)) score = 60;
    else {
      const words = cNorm.split(' ').filter(Boolean);
      const queryTokens = qNorm.split(' ').filter(Boolean);
      if (queryTokens.every((t) => matchesToken(cNorm, words, t))) {
        score = 40;
      }
    }

    if (score === 0) return;
    const key = clean.toLowerCase();
    const existing = candidates.get(key);
    if (!existing || score > existing.score) {
      candidates.set(key, { text: clean, kind, score });
    }
  };

  for (const cat of categories) {
    if (!cat.isActive) continue;
    registerCandidate(getCategoryLabel(cat, lang), 'category');
    if (Array.isArray(cat.subcategories)) {
      for (const sub of cat.subcategories) {
        if (sub.isActive) registerCandidate(sub.name, 'category');
      }
    }
  }

  for (const ev of events) {
    registerCandidate(ev.title, 'event');
    registerCandidate(getEventSubcategoryLabel(ev), 'category');
    registerCandidate(ev.city, 'location');
    registerCandidate(ev.venueName, 'location');
    const area = extractAreaLabel(ev.venueName, ev.address, ev.city);
    registerCandidate(area, 'location');
    registerCandidate(ev.organizerName, 'organizer');
    if (isDeceasedApplicableForDisplay(ev)) {
      registerCandidate(ev.deceasedName, 'deceased');
      registerCandidate(ev.deceasedFatherName || ev.fatherName, 'deceased');
    }
  }

  for (const item of inteqalItems) {
    registerCandidate(item.deceasedName, 'deceased');
    registerCandidate(item.fatherName, 'deceased');
    registerCandidate(item.city, 'location');
    registerCandidate(item.graveyardName, 'location');
  }

  return Array.from(candidates.values())
    .sort((a, b) => b.score - a.score || a.text.localeCompare(b.text))
    .slice(0, limit)
    .map(({ text, kind }) => ({ text, kind }));
}

export function sortSearchEvents(
  items: CommunityEvent[],
  timeScope: SearchTimeScope,
  todayStr: string
): CommunityEvent[] {
  return [...items].sort((a, b) => {
    if (timeScope === 'all') {
      const aPast = isPastEvent(a, todayStr);
      const bPast = isPastEvent(b, todayStr);
      if (aPast !== bPast) return aPast ? 1 : -1;
      if (aPast && bPast) {
        return `${b.eventDate} ${b.startTime || ''}`.localeCompare(
          `${a.eventDate} ${a.startTime || ''}`
        );
      }
    }
    return `${a.eventDate} ${a.startTime || ''}`.localeCompare(
      `${b.eventDate} ${b.startTime || ''}`
    );
  });
}

export function isFatehaEvent(ev: Pick<CommunityEvent, 'categoryId' | 'categoryName'>): boolean {
  return isEsalESawabCategoryLike(ev.categoryId, ev.categoryName);
}

export function filterPublicApprovedEvents(
  events: CommunityEvent[],
  nowMs = Date.now()
): CommunityEvent[] {
  return events.filter((ev) => isEventPubliclyActive(ev, nowMs));
}

export function matchesDateRange(
  ev: CommunityEvent,
  dateFrom?: string,
  dateTo?: string,
  nowMs = Date.now()
): boolean {
  if (isEventEnded(ev, nowMs)) return false;
  const start = (dateFrom || '').trim();
  const end = (dateTo || '').trim();
  if (!start && !end) return true;
  const effectiveEnd = getEffectiveEventEndDate(ev);
  if (start && effectiveEnd < start) return false;
  if (end && ev.eventDate > end) return false;
  return true;
}

export function matchesInteqalDateRange(
  item: InteqalAnnouncement,
  dateFrom?: string,
  dateTo?: string
): boolean {
  const start = (dateFrom || '').trim();
  const end = (dateTo || '').trim();
  if (!start && !end) return true;
  if (!isInteqalPubliclyActive(item)) return false;
  if (start && item.burialDate < start) return false;
  if (end && item.burialDate > end) return false;
  return true;
}

export function filterInteqalForSearch(
  items: InteqalAnnouncement[],
  timeScope: SearchTimeScope,
  todayStr: string,
  useCustomRange = false
): InteqalAnnouncement[] {
  return items
    .filter((item) => {
      if (item.status !== 'published') return false;
      if (!isInteqalPubliclyActive(item)) return false;
      if (useCustomRange) return true;
      if (timeScope === 'today') return item.burialDate === todayStr;
      if (timeScope === 'upcoming') return isInteqalPubliclyActive(item);
      return true;
    })
    .sort((a, b) =>
      `${a.burialDate} ${a.burialTime || ''}`.localeCompare(
        `${b.burialDate} ${b.burialTime || ''}`
      )
    );
}

export function matchesTimeScope(
  ev: CommunityEvent,
  timeScope: SearchTimeScope,
  todayStr: string,
  nowMs = Date.now()
): boolean {
  if (isEventEnded(ev, nowMs)) {
    return false;
  }
  if (timeScope === 'today') {
    return isEventOnDate(ev, todayStr, nowMs);
  }
  return true;
}

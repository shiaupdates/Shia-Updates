import type { CommunityEvent, InteqalAnnouncement, PromotionalBanner } from '../types';

const VIEWED_EVENTS_KEY = 'shia_updates_viewed_events_v1';
const VIEWED_INTEQAL_KEY = 'shia_updates_viewed_inteqal_v1';
const VIEWED_BANNERS_KEY = 'shia_updates_viewed_banners_v1';

const MAX_EVENTS = 40;
const MAX_INTEQAL = 25;
const MAX_BANNERS = 20;

interface CachedEntry<T> {
  id: string;
  viewedAt: number;
  data: T;
}

function stripLargeInlineData<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripLargeInlineData(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (typeof v === 'string' && v.startsWith('data:') && v.length > 16000) {
        continue;
      }
      out[k] = stripLargeInlineData(v);
    }
    return out as T;
  }
  return value;
}

function readEntries<T>(key: string): CachedEntry<T>[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as CachedEntry<T>[]) : [];
  } catch {
    return [];
  }
}

function writeEntries<T>(key: string, entries: CachedEntry<T>[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(entries));
  } catch {
    try {
      const compact = entries.slice(0, Math.max(5, Math.floor(entries.length / 2))).map((entry) => ({
        ...entry,
        data: stripLargeInlineData(entry.data),
      }));
      window.localStorage.setItem(key, JSON.stringify(compact));
    } catch {
      // Ignore storage quota errors
    }
  }
}

function upsertViewedEntry<T extends { id: string }>(key: string, item: T, maxItems: number): void {
  if (!item?.id) return;
  const existing = readEntries<T>(key).filter((entry) => entry && entry.id !== item.id);
  const next: CachedEntry<T>[] = [
    { id: item.id, viewedAt: Date.now(), data: item },
    ...existing,
  ].slice(0, maxItems);
  writeEntries(key, next);
}

function getViewedEntry<T>(key: string, id: string): T | null {
  if (!id) return null;
  const found = readEntries<T>(key).find((entry) => entry && entry.id === id);
  return found ? found.data : null;
}

export function saveViewedEvent(ev: CommunityEvent): void {
  if (!ev?.id || ev.visibility === 'private') return;
  upsertViewedEntry(VIEWED_EVENTS_KEY, ev, MAX_EVENTS);
}

export function getViewedEventById(id: string): CommunityEvent | null {
  const found = getViewedEntry<CommunityEvent>(VIEWED_EVENTS_KEY, id);
  if (found && found.visibility === 'private') return null;
  return found;
}

export function saveViewedInteqal(item: InteqalAnnouncement): void {
  upsertViewedEntry(VIEWED_INTEQAL_KEY, item, MAX_INTEQAL);
}

export function getViewedInteqalById(id: string): InteqalAnnouncement | null {
  return getViewedEntry<InteqalAnnouncement>(VIEWED_INTEQAL_KEY, id);
}

export function saveViewedBanner(banner: PromotionalBanner): void {
  upsertViewedEntry(VIEWED_BANNERS_KEY, banner, MAX_BANNERS);
}

export function getViewedBannerById(id: string): PromotionalBanner | null {
  return getViewedEntry<PromotionalBanner>(VIEWED_BANNERS_KEY, id);
}

import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { deleteObject, ref as storageRef } from 'firebase/storage';
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseUserVerified,
  isFirestoreOfflineOrUnavailableError,
  isFirestoreQuotaError,
  notifyFirestoreQuotaExceeded,
  OperationType,
  storage,
} from '../firebase';
import {
  BLUEPRINT_LIMITS,
  type AdminCmsPageRecord,
  type AdminRoleRecord,
  type AppSettings,
  type AttendanceStatus,
  type BusinessProfile,
  type CalendarCacheMeta,
  type CalendarDigitMode,
  type CityItem,
  type CleanupExpiredResult,
  type CommunityEvent,
  type CommunityNotification,
  type ContactRequestAction,
  type ContactRequestRecord,
  type ContactVisibility,
  type DonationRecord,
  type EventAttendance,
  type EventCategory,
  type EventParkingAvailability,
  type EventSubcategory,
  type EventVisibility,
  type ExpiredListingStat,
  type HijriMonthStartRecord,
  type InteqalAnnouncement,
  type ListingMode,
  type ListingReport,
  type ModerationActionType,
  type ModerationHistoryEntry,
  type ModerationStatus,
  type PrivateContactRecord,
  type PrivateInviteRecord,
  type PromotionalBanner,
  type ReportReason,
  type ShiaOccasionItem,
  type TextSizePreference,
  type UserPrivateInfo,
  type UserProfile,
  type UserRole,
} from '../types';
import { INITIAL_CMS_PAGES } from '../data/adminSeedData';
import { getTranslations } from '../i18n/translations';
import { generatePrivateInviteToken } from '../utils/privateInvite';
import {
  buildStarterBanners,
  buildStarterEvents,
  getDefaultSubcategoriesForCategory,
  INITIAL_CATEGORIES,
  INITIAL_CITIES,
  resolveCategorySubcategories,
} from '../data/seedData';
import { getCityCoordinates, sanitizeExternalBannerUrl } from '../utils/formatters';
import {
  calculatePromotionPriceInr,
  computePromotionEndDate,
  isValidPhone10Digits,
  normalizePhone10Digits,
  PROMOTION_BRAND_MAX_LEN,
  PROMOTION_LINK_MAX_LEN,
  PROMOTION_TAGLINE_MAX_LEN,
  sanitizeHttpsPromotionUrl,
} from '../utils/promotionHelpers';
import {
  getIstTodayDateStr,
  isFatehaCategoryLike,
  isValidCalendarDate,
  validateEventDatesPayload,
  type EventDatesPayloadInput,
} from '../utils/eventDateValidation';
import {
  computeInteqalExpiryMs,
  getInteqalExpiryMs,
  isInteqalExpired,
  isInteqalPubliclyActive,
} from '../utils/inteqalExpiry';
import {
  buildHijriMonthDocId,
  buildInitialIndianHijriSeedRecords,
  formatIndianHijriDateLabel,
  loadCachedHijriMonthStarts,
  saveCachedHijriMonthStarts,
} from '../utils/indianShiaHijri';
import {
  normalizeContactVisibility,
  setContactPrivacyNoticePending,
} from '../utils/contactPrivacy';
import {
  getViewedBannerById,
  getViewedEventById,
  getViewedInteqalById,
  saveViewedBanner,
  saveViewedEvent,
  saveViewedInteqal,
} from '../utils/offlineListingsCache';
import {
  ESAL_E_SAWAB_CATEGORY_ID,
  isLegacyFatehaCategoryLike,
  isLegacyIftarCategoryLike,
  isLegacySehriCategoryLike,
  mapLegacyFatehaSubcategory,
  normalizeCategoryList,
  normalizeEventAudienceType,
  normalizeEventCategoryFields,
  RAMZAN_CATEGORY_ID,
} from '../utils/categoryMigration';
import {
  buildWeeklyInstanceDocId,
  computeEventEndDateTimeMs,
  computeEventExpireAtMs,
  computeNextWeeklyDates,
  isEventEnded,
  isEventExpiredForCleanup,
} from '../utils/eventExpiry';

function clampStr(val: string | undefined, max: number): string {
  return (val ?? '').trim().slice(0, max);
}

export function sanitizeDocId(prefix: string): string {
  const raw = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  return raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, BLUEPRINT_LIMITS.idMax);
}

const CACHE_KEYS = {
  categories: 'shia_updates_cache_categories_v1',
  cities: 'shia_updates_cache_cities_v1',
  events: 'shia_updates_cache_events_v1',
  banners: 'shia_updates_cache_banners_v1',
  businesses: 'shia_updates_cache_businesses_v1',
  inteqal: 'shia_updates_cache_inteqal_v1',
  settings: 'shia_updates_cache_settings_v1',
  shiaOccasions: 'shia_updates_cache_shia_occasions_v1',
  seedSyncAt: 'shia_updates_seed_sync_v4_at',
} as const;

const SEED_SYNC_COOLDOWN_MS = 12 * 60 * 60 * 1000;
const ACCESS_ROLE_CACHE_TTL_MS = 5 * 60 * 1000;
const USER_PROFILE_MEM_CACHE_TTL_MS = 2 * 60 * 1000;
const STATIC_REF_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const APP_SETTINGS_CACHE_TTL_MS = 30 * 60 * 1000;

function stripOversizedDataUris<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripOversizedDataUris(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (typeof v === 'string' && v.startsWith('data:') && v.length > 8000) {
        continue;
      }
      out[k] = stripOversizedDataUris(v);
    }
    return out as T;
  }
  return value;
}

function loadCachedJson<T>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function getCacheAgeMs(key: string): number {
  if (typeof window === 'undefined') return Number.POSITIVE_INFINITY;
  try {
    const ts = Number(window.localStorage.getItem(`${key}_ts`) || '0');
    if (!Number.isFinite(ts) || ts <= 0) return Number.POSITIVE_INFINITY;
    return Math.max(0, Date.now() - ts);
  } catch {
    return Number.POSITIVE_INFINITY;
  }
}

function saveCachedJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.localStorage.setItem(`${key}_ts`, String(Date.now()));
  } catch {
    try {
      window.localStorage.setItem(key, JSON.stringify(stripOversizedDataUris(value)));
      window.localStorage.setItem(`${key}_ts`, String(Date.now()));
    } catch {
      // Ignore storage quota errors
    }
  }
}

function handleReadSubscriptionError(
  err: unknown,
  operationType: OperationType,
  path: string,
  onGracefulFallback?: () => void
): void {
  if (isFirestoreQuotaError(err)) {
    notifyFirestoreQuotaExceeded(err);
    onGracefulFallback?.();
    return;
  }
  if (isFirestoreOfflineOrUnavailableError(err)) {
    onGracefulFallback?.();
    return;
  }
  handleFirestoreError(err, operationType, path);
}

// Subscribe to Active Categories (or all if admin)
export function subscribeCategories(
  isAdmin: boolean,
  onData: (items: EventCategory[]) => void
): Unsubscribe {
  const path = 'categories';
  const cached = loadCachedJson<EventCategory[]>(CACHE_KEYS.categories);
  const hasCached = Array.isArray(cached) && cached.length > 0;
  if (hasCached) {
    const normalizedCached = normalizeCategoryList(cached);
    onData(isAdmin ? normalizedCached : normalizedCached.filter((cat) => cat.isActive));
  }

  const mapDocs = (docs: Array<{ data: () => unknown }>) => {
    const mapped = docs.map((d) => {
      const cat = d.data() as EventCategory;
      if (Array.isArray(cat.subcategories)) {
        return { ...cat, subcategories: resolveCategorySubcategories(cat) };
      }
      const defaults = getDefaultSubcategoriesForCategory(cat.id, cat.name);
      return defaults.length > 0 ? { ...cat, subcategories: defaults } : cat;
    });
    const items = normalizeCategoryList(mapped);
    saveCachedJson(CACHE_KEYS.categories, items);
    return isAdmin ? items : items.filter((cat) => cat.isActive);
  };

  if (!isAdmin) {
    if (hasCached && getCacheAgeMs(CACHE_KEYS.categories) < STATIC_REF_CACHE_TTL_MS) {
      return () => {};
    }
    let cancelled = false;
    void getDocs(query(collection(db, path), where('isActive', '==', true), limit(60)))
      .then((snap) => {
        if (cancelled) return;
        onData(mapDocs(snap.docs));
      })
      .catch((err) =>
        handleReadSubscriptionError(err, OperationType.LIST, path, () => {
          if (cancelled) return;
          const fallback = loadCachedJson<EventCategory[]>(CACHE_KEYS.categories);
          if (Array.isArray(fallback) && fallback.length > 0) {
            onData(normalizeCategoryList(fallback).filter((cat) => cat.isActive));
          }
        })
      );
    return () => {
      cancelled = true;
    };
  }

  return onSnapshot(
    query(collection(db, path), limit(100)),
    (snap) => {
      onData(mapDocs(snap.docs));
    },
    (err) =>
      handleReadSubscriptionError(err, OperationType.LIST, path, () => {
        const fallback = loadCachedJson<EventCategory[]>(CACHE_KEYS.categories);
        if (Array.isArray(fallback) && fallback.length > 0) {
          onData(normalizeCategoryList(fallback));
        }
      })
  );
}

// Subscribe to Active Cities (or all if admin)
export function subscribeCities(
  isAdmin: boolean,
  onData: (items: CityItem[]) => void
): Unsubscribe {
  const path = 'cities';
  const cached = loadCachedJson<CityItem[]>(CACHE_KEYS.cities);
  const hasCached = Array.isArray(cached) && cached.length > 0;
  if (hasCached) {
    onData(isAdmin ? cached : cached.filter((city) => city.isActive !== false));
  }

  const mapDocs = (docs: Array<{ data: () => unknown }>) => {
    const items = docs
      .map((d) => d.data() as CityItem)
      .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
    saveCachedJson(CACHE_KEYS.cities, items);
    return items;
  };

  if (!isAdmin) {
    if (hasCached && getCacheAgeMs(CACHE_KEYS.cities) < STATIC_REF_CACHE_TTL_MS) {
      return () => {};
    }
    let cancelled = false;
    void getDocs(query(collection(db, path), where('isActive', '==', true), limit(150)))
      .then((snap) => {
        if (cancelled) return;
        onData(mapDocs(snap.docs));
      })
      .catch((err) =>
        handleReadSubscriptionError(err, OperationType.LIST, path, () => {
          if (cancelled) return;
          const fallback = loadCachedJson<CityItem[]>(CACHE_KEYS.cities);
          if (Array.isArray(fallback) && fallback.length > 0) {
            onData(fallback.filter((city) => city.isActive !== false));
          }
        })
      );
    return () => {
      cancelled = true;
    };
  }

  return onSnapshot(
    query(collection(db, path), limit(200)),
    (snap) => {
      onData(mapDocs(snap.docs));
    },
    (err) =>
      handleReadSubscriptionError(err, OperationType.LIST, path, () => {
        const fallback = loadCachedJson<CityItem[]>(CACHE_KEYS.cities);
        if (Array.isArray(fallback) && fallback.length > 0) {
          onData(fallback);
        }
      })
  );
}

// Subscribe to Published/Completed Approved Events
function normalizeEventDoc(ev: CommunityEvent): CommunityEvent {
  return normalizeEventCategoryFields(ev);
}

function isNonNamazEvent(ev: CommunityEvent): boolean {
  return ev.categoryId !== 'cat_namaz' && ev.categoryName.trim().toLowerCase() !== 'namaz';
}

function isPublicApprovedEvent(ev: CommunityEvent): boolean {
  return (
    isNonNamazEvent(ev) &&
    ev.visibility !== 'private' &&
    ev.moderationStatus === 'approved' &&
    (ev.status === 'published' || ev.status === 'completed')
  );
}

export function subscribePublicEvents(onData: (items: CommunityEvent[]) => void): Unsubscribe {
  const path = 'events';
  const cached = loadCachedJson<CommunityEvent[]>(CACHE_KEYS.events);
  if (Array.isArray(cached) && cached.length > 0) {
    onData(cached.map(normalizeEventDoc).filter(isPublicApprovedEvent));
  }

  const q = query(
    collection(db, path),
    where('status', 'in', ['published', 'completed']),
    where('moderationStatus', '==', 'approved'),
    limit(150)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => normalizeEventDoc(d.data() as CommunityEvent))
        .filter(isPublicApprovedEvent)
        .sort((a, b) =>
          `${a.eventDate} ${a.startTime || ''}`.localeCompare(`${b.eventDate} ${b.startTime || ''}`)
        );
      saveCachedJson(CACHE_KEYS.events, items);
      onData(items);
    },
    (err) =>
      handleReadSubscriptionError(err, OperationType.LIST, path, () => {
        const fallback = loadCachedJson<CommunityEvent[]>(CACHE_KEYS.events);
        onData(
          Array.isArray(fallback)
            ? fallback.map(normalizeEventDoc).filter(isPublicApprovedEvent)
            : []
        );
      })
  );
}

function findEventInLocalCaches(eventId: string): CommunityEvent | null {
  const viewed = getViewedEventById(eventId);
  if (viewed) {
    const ev = normalizeEventDoc(viewed);
    if (isNonNamazEvent(ev)) return ev;
  }
  const cached = loadCachedJson<CommunityEvent[]>(CACHE_KEYS.events);
  if (Array.isArray(cached)) {
    const hit = cached.find((e) => e.id === eventId);
    if (hit) {
      const ev = normalizeEventDoc(hit);
      if (isNonNamazEvent(ev)) return ev;
    }
  }
  return null;
}

export async function fetchEventById(eventId: string): Promise<CommunityEvent | null> {
  if (!eventId) return null;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    try {
      const cachedSnap = await getDocFromCache(doc(db, 'events', eventId));
      if (cachedSnap.exists()) {
        const ev = normalizeEventDoc(cachedSnap.data() as CommunityEvent);
        if (isNonNamazEvent(ev)) {
          saveViewedEvent(ev);
          return ev;
        }
      }
    } catch {
      // Fall back to localStorage viewed/list cache
    }
    return findEventInLocalCaches(eventId);
  }
  try {
    const snap = await getDoc(doc(db, 'events', eventId));
    if (!snap.exists()) return null;
    const ev = normalizeEventDoc(snap.data() as CommunityEvent);
    if (!isNonNamazEvent(ev)) return null;
    saveViewedEvent(ev);
    return ev;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      notifyFirestoreQuotaExceeded(err);
    }
    try {
      const cachedSnap = await getDocFromCache(doc(db, 'events', eventId));
      if (cachedSnap.exists()) {
        const ev = normalizeEventDoc(cachedSnap.data() as CommunityEvent);
        if (isNonNamazEvent(ev)) {
          saveViewedEvent(ev);
          return ev;
        }
      }
    } catch {
      // Ignore cache miss
    }
    return findEventInLocalCaches(eventId);
  }
}

function findInteqalInLocalCaches(announcementId: string): InteqalAnnouncement | null {
  const viewed = getViewedInteqalById(announcementId);
  if (viewed && isInteqalPubliclyActive(viewed)) {
    return viewed;
  }
  const cached = loadCachedJson<InteqalAnnouncement[]>(CACHE_KEYS.inteqal);
  if (Array.isArray(cached)) {
    const hit = cached.find((item) => item.id === announcementId);
    if (hit && isInteqalPubliclyActive(hit)) return hit;
  }
  return null;
}

export async function fetchInteqalById(announcementId: string): Promise<InteqalAnnouncement | null> {
  if (!announcementId) return null;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    try {
      const cachedSnap = await getDocFromCache(doc(db, 'inteqalAnnouncements', announcementId));
      if (cachedSnap.exists()) {
        const data = cachedSnap.data() as InteqalAnnouncement;
        saveViewedInteqal(data);
        return data;
      }
    } catch {
      // Fall back to localStorage viewed/list cache
    }
    return findInteqalInLocalCaches(announcementId);
  }
  try {
    const snap = await getDoc(doc(db, 'inteqalAnnouncements', announcementId));
    if (!snap.exists()) return null;
    const data = snap.data() as InteqalAnnouncement;
    saveViewedInteqal(data);
    return data;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      notifyFirestoreQuotaExceeded(err);
    }
    try {
      const cachedSnap = await getDocFromCache(doc(db, 'inteqalAnnouncements', announcementId));
      if (cachedSnap.exists()) {
        const data = cachedSnap.data() as InteqalAnnouncement;
        saveViewedInteqal(data);
        return data;
      }
    } catch {
      // Ignore cache miss
    }
    return findInteqalInLocalCaches(announcementId);
  }
}

function findBannerInLocalCaches(bannerId: string): PromotionalBanner | null {
  const viewed = getViewedBannerById(bannerId);
  if (viewed) return viewed;
  const cached = loadCachedJson<PromotionalBanner[]>(CACHE_KEYS.banners);
  if (Array.isArray(cached)) {
    return cached.find((b) => b.id === bannerId) || null;
  }
  return null;
}

export async function fetchBannerById(bannerId: string): Promise<PromotionalBanner | null> {
  if (!bannerId) return null;
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    try {
      const cachedSnap = await getDocFromCache(doc(db, 'banners', bannerId));
      if (cachedSnap.exists()) {
        const data = cachedSnap.data() as PromotionalBanner;
        saveViewedBanner(data);
        return data;
      }
    } catch {
      // Fall back to localStorage viewed/list cache
    }
    return findBannerInLocalCaches(bannerId);
  }
  try {
    const snap = await getDoc(doc(db, 'banners', bannerId));
    if (!snap.exists()) return null;
    const data = snap.data() as PromotionalBanner;
    saveViewedBanner(data);
    return data;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      notifyFirestoreQuotaExceeded(err);
    }
    try {
      const cachedSnap = await getDocFromCache(doc(db, 'banners', bannerId));
      if (cachedSnap.exists()) {
        const data = cachedSnap.data() as PromotionalBanner;
        saveViewedBanner(data);
        return data;
      }
    } catch {
      // Ignore cache miss
    }
    return findBannerInLocalCaches(bannerId);
  }
}

// Subscribe to Organizer's Own Events (includes drafts, cancelled, pending)
export function subscribeOrganizerEvents(
  uid: string,
  onData: (items: CommunityEvent[]) => void,
  maxLimit = 200
): Unsubscribe {
  const path = 'events';
  const q = query(collection(db, path), where('organizerId', '==', uid), limit(maxLimit));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => normalizeEventDoc(d.data() as CommunityEvent))
        .filter(isNonNamazEvent)
        .sort((a, b) =>
          `${b.eventDate} ${b.startTime || ''}`.localeCompare(`${a.eventDate} ${a.startTime || ''}`)
        );
      onData(items);
    },
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to ALL Events (Admin only)
export function subscribeAllEventsAdmin(
  onData: (items: CommunityEvent[]) => void,
  options?: { maxLimit?: number; onRawCount?: (count: number) => void }
): Unsubscribe {
  const path = 'events';
  const effectiveLimit =
    typeof options?.maxLimit === 'number' && options.maxLimit > 0 ? options.maxLimit : 300;
  return onSnapshot(
    query(collection(db, path), limit(effectiveLimit)),
    (snap) => {
      options?.onRawCount?.(snap.docs.length);
      const items = snap.docs
        .map((d) => normalizeEventDoc(d.data() as CommunityEvent))
        .filter(isNonNamazEvent)
        .sort((a, b) =>
          `${b.eventDate} ${b.startTime || ''}`.localeCompare(`${a.eventDate} ${a.startTime || ''}`)
        );
      onData(items);
    },
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to User's Own Attendance
export function subscribeUserAttendance(
  uid: string,
  onData: (items: Record<string, EventAttendance>) => void,
  maxLimit = 200
): Unsubscribe {
  const path = 'attendance';
  const q = query(collection(db, path), where('userId', '==', uid), limit(maxLimit));
  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, EventAttendance> = {};
      for (const d of snap.docs) {
        const rec = d.data() as EventAttendance;
        map[rec.eventId] = rec;
      }
      onData(map);
    },
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to Event Guest List (Strictly for Event Organizer or Admin — enforced by Firestore Rules)
export function subscribeEventAttendanceForOrganizer(
  eventId: string,
  organizerId: string,
  onData: (items: EventAttendance[]) => void,
  maxLimit = 200
): Unsubscribe {
  if (!eventId || !organizerId) {
    onData([]);
    return () => {};
  }
  const path = 'attendance';
  const q = query(
    collection(db, path),
    where('eventId', '==', eventId),
    where('organizerId', '==', organizerId),
    limit(maxLimit)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as EventAttendance)
        .sort((a, b) => extractCreatedAtMs(b.updatedAt) - extractCreatedAtMs(a.updatedAt));
      onData(items);
    },
    (err) => {
      handleReadSubscriptionError(err, OperationType.LIST, path, () => onData([]));
    }
  );
}

// Fetch specific events by ID (e.g., private invited events user has joined/responded to)
export async function fetchEventsByIds(eventIds: string[]): Promise<CommunityEvent[]> {
  const uniqueIds = Array.from(
    new Set(eventIds.map((id) => id.trim()).filter(Boolean))
  ).slice(0, 40);
  if (uniqueIds.length === 0) return [];

  const results = await Promise.all(
    uniqueIds.map(async (eventId) => {
      try {
        const snap = await getDoc(doc(db, 'events', eventId));
        if (!snap.exists()) return null;
        const ev = normalizeEventDoc(snap.data() as CommunityEvent);
        return isNonNamazEvent(ev) ? ev : null;
      } catch {
        return null;
      }
    })
  );
  return results.filter((item): item is CommunityEvent => Boolean(item));
}

async function upsertPrivateInviteDoc(
  token: string,
  eventId: string,
  organizerId: string,
  isActive: boolean
): Promise<void> {
  const inviteRef = doc(db, 'privateInvites', token);
  const existingSnap = await getDoc(inviteRef);
  if (existingSnap.exists()) {
    await updateDoc(inviteRef, {
      isActive,
      updatedAt: serverTimestamp(),
    });
  } else {
    await setDoc(inviteRef, {
      token,
      eventId,
      organizerId,
      isActive,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }
}

export async function setPrivateInviteLinkActive(
  eventId: string,
  active: boolean
): Promise<{ token: string; active: boolean }> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error('Please sign in with your verified account first.');
  }
  const eventRef = doc(db, 'events', eventId);
  try {
    const snap = await getDoc(eventRef);
    if (!snap.exists()) {
      throw new Error('Event not found.');
    }
    const ev = normalizeEventDoc(snap.data() as CommunityEvent);
    const isAdminUser = await checkIsAdmin(currentUser.uid, currentUser.email);
    const isCreator =
      ev.userId === currentUser.uid ||
      ev.organizerId === currentUser.uid ||
      ev.createdBy === currentUser.uid;
    if (!isCreator && !isAdminUser) {
      throw new Error('Only the organizer can manage this invite link.');
    }
    if (ev.visibility !== 'private') {
      throw new Error(getTranslations('en').commonMisc.inviteOnlyPrivateError);
    }

    const token = ev.privateToken && ev.privateToken.length >= 16
      ? ev.privateToken
      : generatePrivateInviteToken();

    await updateDoc(eventRef, {
      ...buildLegacyEventRepairPatch(eventId, ev),
      privateToken: token,
      inviteLinkActive: active,
      updatedAt: serverTimestamp(),
    });
    await upsertPrivateInviteDoc(token, eventId, ev.organizerId || currentUser.uid, active);
    return { token, active };
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Missing or insufficient permissions')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `events/${eventId}`);
  }
}

export async function regeneratePrivateInviteLink(eventId: string): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error('Please sign in with your verified account first.');
  }
  const eventRef = doc(db, 'events', eventId);
  try {
    const snap = await getDoc(eventRef);
    if (!snap.exists()) {
      throw new Error('Event not found.');
    }
    const ev = normalizeEventDoc(snap.data() as CommunityEvent);
    const isAdminUser = await checkIsAdmin(currentUser.uid, currentUser.email);
    const isCreator =
      ev.userId === currentUser.uid ||
      ev.organizerId === currentUser.uid ||
      ev.createdBy === currentUser.uid;
    if (!isCreator && !isAdminUser) {
      throw new Error('Only the organizer can rotate this invite link.');
    }
    if (ev.visibility !== 'private') {
      throw new Error(getTranslations('en').commonMisc.inviteOnlyPrivateError);
    }

    const oldToken = ev.privateToken;
    const newToken = generatePrivateInviteToken();
    await updateDoc(eventRef, {
      ...buildLegacyEventRepairPatch(eventId, ev),
      privateToken: newToken,
      inviteLinkActive: true,
      updatedAt: serverTimestamp(),
    });
    await upsertPrivateInviteDoc(newToken, eventId, ev.organizerId || currentUser.uid, true);
    if (oldToken && oldToken !== newToken && oldToken.length >= 16) {
      try {
        await updateDoc(doc(db, 'privateInvites', oldToken), {
          isActive: false,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Best-effort deactivation; event.privateToken already rotated so old link is invalid
      }
    }
    return newToken;
  } catch (err) {
    if (err instanceof Error && !err.message.includes('Missing or insufficient permissions')) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `events/${eventId}`);
  }
}

export async function resolveAndJoinPrivateInvite(
  rawToken: string
): Promise<CommunityEvent> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error('LOGIN_REQUIRED');
  }
  const token = clampStr(rawToken, 64);
  if (!token || token.length < 16 || !BLUEPRINT_LIMITS.idPattern.test(token)) {
    throw new Error('INVALID_OR_CLOSED_INVITE');
  }

  let inviteSnap;
  try {
    inviteSnap = await getDoc(doc(db, 'privateInvites', token));
  } catch {
    throw new Error('INVALID_OR_CLOSED_INVITE');
  }
  if (!inviteSnap.exists()) {
    throw new Error('INVALID_OR_CLOSED_INVITE');
  }
  const invite = inviteSnap.data() as PrivateInviteRecord;
  if (!invite.isActive || !invite.eventId) {
    throw new Error('INVALID_OR_CLOSED_INVITE');
  }

  const isCreatorOrAdmin =
    invite.organizerId === currentUser.uid ||
    (await checkIsAdmin(currentUser.uid, currentUser.email));

  if (!isCreatorOrAdmin) {
    try {
      await setDoc(doc(db, 'events', invite.eventId, 'invitedUsers', currentUser.uid), {
        uid: currentUser.uid,
        eventId: invite.eventId,
        token,
        joinedAt: serverTimestamp(),
      });
    } catch {
      throw new Error('INVALID_OR_CLOSED_INVITE');
    }
  }

  let evSnap;
  try {
    evSnap = await getDoc(doc(db, 'events', invite.eventId));
  } catch {
    throw new Error('INVALID_OR_CLOSED_INVITE');
  }
  if (!evSnap.exists()) {
    throw new Error('INVALID_OR_CLOSED_INVITE');
  }
  const ev = normalizeEventDoc(evSnap.data() as CommunityEvent);
  if (!isCreatorOrAdmin) {
    if (
      ev.visibility !== 'private' ||
      ev.inviteLinkActive !== true ||
      ev.privateToken !== token ||
      ev.moderationStatus !== 'private_live' ||
      (ev.status !== 'published' && ev.status !== 'completed')
    ) {
      throw new Error('INVALID_OR_CLOSED_INVITE');
    }
  }
  return ev;
}

// Subscribe to Active Banners
export function subscribeActiveBanners(onData: (items: PromotionalBanner[]) => void): Unsubscribe {
  const path = 'banners';
  const cached = loadCachedJson<PromotionalBanner[]>(CACHE_KEYS.banners);
  if (Array.isArray(cached) && cached.length > 0) {
    onData(cached);
  }

  const q = query(collection(db, path), where('status', '==', 'active'), limit(40));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as PromotionalBanner);
      saveCachedJson(CACHE_KEYS.banners, items);
      onData(items);
    },
    (err) =>
      handleReadSubscriptionError(err, OperationType.LIST, path, () => {
        const fallback = loadCachedJson<PromotionalBanner[]>(CACHE_KEYS.banners);
        onData(Array.isArray(fallback) ? fallback : []);
      })
  );
}

// Subscribe to Public Active Businesses (Community Brands)
export function subscribePublicBusinesses(onData: (items: BusinessProfile[]) => void): Unsubscribe {
  const path = 'businesses';
  const cached = loadCachedJson<BusinessProfile[]>(CACHE_KEYS.businesses);
  const hasCached = Array.isArray(cached) && cached.length > 0;
  if (hasCached) {
    onData(cached.filter((b) => b.status === 'active'));
  }

  if (hasCached && getCacheAgeMs(CACHE_KEYS.businesses) < STATIC_REF_CACHE_TTL_MS) {
    return () => {};
  }

  let cancelled = false;
  void getDocs(query(collection(db, path), where('status', '==', 'active'), limit(80)))
    .then((snap) => {
      if (cancelled) return;
      const items = snap.docs
        .map((d) => d.data() as BusinessProfile)
        .filter((b) => b.status === 'active');
      saveCachedJson(CACHE_KEYS.businesses, items);
      onData(items);
    })
    .catch((err) =>
      handleReadSubscriptionError(err, OperationType.LIST, path, () => {
        if (cancelled) return;
        const fallback = loadCachedJson<BusinessProfile[]>(CACHE_KEYS.businesses);
        onData(
          Array.isArray(fallback)
            ? fallback.filter((b) => b.status === 'active')
            : []
        );
      })
    );
  return () => {
    cancelled = true;
  };
}

// Subscribe to User's Submitted Banners
export function subscribeUserBanners(
  uid: string,
  onData: (items: PromotionalBanner[]) => void,
  maxLimit = 100
): Unsubscribe {
  const path = 'banners';
  const q = query(collection(db, path), where('submittedByUid', '==', uid), limit(maxLimit));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as PromotionalBanner));
    },
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to ALL Banners (Admin only)
export function subscribeAllBannersAdmin(
  onData: (items: PromotionalBanner[]) => void,
  options?: { maxLimit?: number; onRawCount?: (count: number) => void }
): Unsubscribe {
  const path = 'banners';
  const effectiveLimit =
    typeof options?.maxLimit === 'number' && options.maxLimit > 0 ? options.maxLimit : 150;
  return onSnapshot(
    query(collection(db, path), limit(effectiveLimit)),
    (snap) => {
      options?.onRawCount?.(snap.docs.length);
      onData(snap.docs.map((d) => d.data() as PromotionalBanner));
    },
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to User Notifications
export function subscribeNotifications(
  uid: string,
  onData: (items: CommunityNotification[]) => void
): Unsubscribe {
  const path = 'notifications';
  const q = query(collection(db, path), where('targetUid', 'in', ['all', uid]), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => d.data() as CommunityNotification);
      onData(items.reverse());
    },
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to User Notification Read Receipts
export function subscribeReadNotifications(
  uid: string,
  onData: (readIds: Set<string>) => void,
  maxLimit = 200
): Unsubscribe {
  const path = `users/${uid}/readNotifications`;
  return onSnapshot(
    query(collection(db, path), limit(maxLimit)),
    (snap) => {
      onData(new Set(snap.docs.map((d) => d.id)));
    },
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to User Donations
export function subscribeUserDonations(
  uid: string,
  onData: (items: DonationRecord[]) => void,
  maxLimit = 100
): Unsubscribe {
  const path = 'donations';
  const q = query(collection(db, path), where('donorUid', '==', uid), limit(maxLimit));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as DonationRecord)),
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to ALL Donations (Admin only)
export function subscribeAllDonationsAdmin(
  onData: (items: DonationRecord[]) => void,
  options?: { maxLimit?: number; onRawCount?: (count: number) => void }
): Unsubscribe {
  const path = 'donations';
  const effectiveLimit =
    typeof options?.maxLimit === 'number' && options.maxLimit > 0 ? options.maxLimit : 200;
  return onSnapshot(
    query(collection(db, path), limit(effectiveLimit)),
    (snap) => {
      options?.onRawCount?.(snap.docs.length);
      onData(snap.docs.map((d) => d.data() as DonationRecord));
    },
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to ALL Users (Admin/Owner only)
export function subscribeAllUsersAdmin(
  onData: (items: UserProfile[]) => void,
  options?: { maxLimit?: number; onRawCount?: (count: number) => void }
): Unsubscribe {
  const path = 'users';
  const effectiveLimit =
    typeof options?.maxLimit === 'number' && options.maxLimit > 0 ? options.maxLimit : 300;
  return onSnapshot(
    query(collection(db, path), limit(effectiveLimit)),
    (snap) => {
      options?.onRawCount?.(snap.docs.length);
      onData(snap.docs.map((d) => d.data() as UserProfile));
    },
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to Active Admin Role Grants (Admin/Owner only)
export function subscribeAdminsList(
  onData: (items: AdminRoleRecord[]) => void,
  options?: { maxLimit?: number; onRawCount?: (count: number) => void }
): Unsubscribe {
  const path = 'admins';
  const effectiveLimit =
    typeof options?.maxLimit === 'number' && options.maxLimit > 0 ? options.maxLimit : 100;
  return onSnapshot(
    query(collection(db, path), limit(effectiveLimit)),
    (snap) => {
      options?.onRawCount?.(snap.docs.length);
      onData(snap.docs.map((d) => d.data() as AdminRoleRecord));
    },
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

function normalizeAppSettings(raw: AppSettings | null): AppSettings | null {
  if (!raw) return null;
  const listingMode: ListingMode = raw.listingMode === 'paid' ? 'paid' : 'free';
  const paidListingPlaceholderPriceInr =
    typeof raw.paidListingPlaceholderPriceInr === 'number' &&
    Number.isFinite(raw.paidListingPlaceholderPriceInr) &&
    raw.paidListingPlaceholderPriceInr >= 0
      ? Math.min(100000, Math.round(raw.paidListingPlaceholderPriceInr))
      : typeof raw.eventPublishingFeeInr === 'number' &&
        Number.isFinite(raw.eventPublishingFeeInr) &&
        raw.eventPublishingFeeInr >= 0
      ? Math.min(100000, Math.round(raw.eventPublishingFeeInr))
      : 199;
  const paidMonthlyPlanPriceInr =
    typeof raw.paidMonthlyPlanPriceInr === 'number' &&
    Number.isFinite(raw.paidMonthlyPlanPriceInr) &&
    raw.paidMonthlyPlanPriceInr >= 0
      ? Math.min(500000, Math.round(raw.paidMonthlyPlanPriceInr))
      : 999;
  return {
    ...raw,
    listingMode,
    paidListingPlaceholderPriceInr,
    paidMonthlyPlanPriceInr,
  };
}

// Subscribe to Global App Settings
export function subscribeAppSettings(onData: (settings: AppSettings | null) => void): Unsubscribe {
  const path = 'appSettings/global';
  const cached = normalizeAppSettings(loadCachedJson<AppSettings>(CACHE_KEYS.settings));
  if (cached) {
    onData(cached);
  }

  if (cached && getCacheAgeMs(CACHE_KEYS.settings) < APP_SETTINGS_CACHE_TTL_MS) {
    return () => {};
  }

  let cancelled = false;
  void getDoc(doc(db, 'appSettings', 'global'))
    .then((snap) => {
      if (cancelled) return;
      const next = snap.exists() ? normalizeAppSettings(snap.data() as AppSettings) : null;
      if (next) {
        saveCachedJson(CACHE_KEYS.settings, next);
      }
      onData(next);
    })
    .catch((err) =>
      handleReadSubscriptionError(err, OperationType.GET, path, () => {
        if (cancelled) return;
        const fallback = normalizeAppSettings(loadCachedJson<AppSettings>(CACHE_KEYS.settings));
        if (fallback) onData(fallback);
      })
    );
  return () => {
    cancelled = true;
  };
}

// Subscribe to User's Today Listing Submission Count (Resets daily at 12:00 AM IST)
export function subscribeTodaySubmissionCount(
  uid: string,
  onData: (count: number) => void
): Unsubscribe {
  let active = true;
  let activeDateKey = getTodayYyyyMmDd();
  let innerUnsub: Unsubscribe | null = null;

  const attachForDate = (dateKey: string) => {
    innerUnsub?.();
    const path = `users/${uid}/dailySubmissions/${dateKey}`;
    innerUnsub = onSnapshot(
      doc(db, 'users', uid, 'dailySubmissions', dateKey),
      (snap) => {
        if (!active) return;
        const count = snap.exists()
          ? Math.max(0, Number((snap.data() as { count?: number }).count || 0))
          : 0;
        onData(count);
      },
      (err) =>
        handleReadSubscriptionError(err, OperationType.GET, path, () => {
          if (active) onData(0);
        })
    );
  };

  attachForDate(activeDateKey);

  const rolloverInterval = setInterval(() => {
    if (!active) return;
    const currentKey = getTodayYyyyMmDd();
    if (currentKey !== activeDateKey) {
      activeDateKey = currentKey;
      onData(0);
      attachForDate(currentKey);
    }
  }, 30000);

  return () => {
    active = false;
    clearInterval(rolloverInterval);
    innerUnsub?.();
  };
}

// Subscribe to Indian Shia Hijri Month Starts with Offline & Quota Cache Fallback
export function subscribeHijriMonthStarts(
  onData: (records: HijriMonthStartRecord[], meta: CalendarCacheMeta) => void
): Unsubscribe {
  const path = 'hijriMonthStarts';
  const cached = loadCachedHijriMonthStarts();
  if (cached.records.length > 0) {
    onData(cached.records, {
      isOfflineFallback: typeof navigator !== 'undefined' && !navigator.onLine,
      lastSyncedAt: cached.lastSyncedAt,
      source: 'cache',
    });
  }

  const syncedMs = cached.lastSyncedAt ? Date.parse(cached.lastSyncedAt) : NaN;
  if (
    cached.records.length > 0 &&
    Number.isFinite(syncedMs) &&
    Date.now() - syncedMs < STATIC_REF_CACHE_TTL_MS
  ) {
    return () => {};
  }

  let cancelled = false;
  void getDocs(query(collection(db, path), limit(120)))
    .then((snap) => {
      if (cancelled) return;
      const items = snap.docs
        .map((d) => d.data() as HijriMonthStartRecord)
        .sort((a, b) => {
          if (b.hijriYear !== a.hijriYear) return b.hijriYear - a.hijriYear;
          return b.hijriMonth - a.hijriMonth;
        });
      const syncedAt = saveCachedHijriMonthStarts(items);
      onData(items, {
        isOfflineFallback: false,
        lastSyncedAt: syncedAt,
        source: 'live',
      });
    })
    .catch((err) => {
      handleReadSubscriptionError(err, OperationType.LIST, path, () => {
        if (cancelled) return;
        const latestCached = loadCachedHijriMonthStarts();
        onData(latestCached.records, {
          isOfflineFallback: true,
          lastSyncedAt: latestCached.lastSyncedAt,
          source: latestCached.records.length > 0 ? 'cache' : 'baseline',
        });
      });
    });
  return () => {
    cancelled = true;
  };
}

export function subscribeShiaOccasions(
  onData: (records: ShiaOccasionItem[]) => void
): Unsubscribe {
  const path = 'shiaOccasions';
  const cached = loadCachedJson<ShiaOccasionItem[]>(CACHE_KEYS.shiaOccasions);
  const hasCached = Array.isArray(cached) && cached.length > 0;
  if (hasCached) {
    onData(cached);
  }

  if (hasCached && getCacheAgeMs(CACHE_KEYS.shiaOccasions) < STATIC_REF_CACHE_TTL_MS) {
    return () => {};
  }

  let cancelled = false;
  void getDocs(query(collection(db, path), limit(250)))
    .then((snap) => {
      if (cancelled) return;
      const items = snap.docs.map((d) => d.data() as ShiaOccasionItem);
      saveCachedJson(CACHE_KEYS.shiaOccasions, items);
      onData(items);
    })
    .catch((err) => {
      handleReadSubscriptionError(err, OperationType.LIST, path, () => {
        if (cancelled) return;
        const fallback = loadCachedJson<ShiaOccasionItem[]>(CACHE_KEYS.shiaOccasions);
        onData(Array.isArray(fallback) ? fallback : []);
      });
    });
  return () => {
    cancelled = true;
  };
}

// Subscribe to Published Live Inteqal Announcements (Nationwide, auto-excludes items past funeral + 24h IST)
export function subscribePublishedInteqalAnnouncements(
  onData: (items: InteqalAnnouncement[]) => void
): Unsubscribe {
  const path = 'inteqalAnnouncements';
  const q = query(collection(db, path), where('status', '==', 'published'), limit(60));

  let latestRawDocs: InteqalAnnouncement[] = [];
  let expiryTimer: number | null = null;

  const clearScheduledTimer = () => {
    if (expiryTimer !== null) {
      window.clearTimeout(expiryTimer);
      expiryTimer = null;
    }
  };

  const evaluateAndEmit = () => {
    clearScheduledTimer();
    const nowMs = Date.now();
    const activeItems = latestRawDocs
      .filter((item) => isInteqalPubliclyActive(item, nowMs))
      .sort((a, b) => {
        const urgentDiff = (b.isUrgent ? 1 : 0) - (a.isUrgent ? 1 : 0);
        if (urgentDiff !== 0) return urgentDiff;
        const dateCmp = (b.burialDate || '').localeCompare(a.burialDate || '');
        if (dateCmp !== 0) return dateCmp;
        return (b.id || '').localeCompare(a.id || '');
      });

    onData(activeItems);

    // Schedule automatic removal at the next upcoming expiry instant even without manual refresh
    let nextExpiryDelayMs = Infinity;
    for (const item of activeItems) {
      const expiryMs = getInteqalExpiryMs(item);
      if (expiryMs !== null && expiryMs > nowMs) {
        const delay = expiryMs - nowMs + 250;
        if (delay < nextExpiryDelayMs) {
          nextExpiryDelayMs = delay;
        }
      }
    }

    if (Number.isFinite(nextExpiryDelayMs) && typeof window !== 'undefined') {
      const boundedDelay = Math.min(nextExpiryDelayMs, 60 * 60 * 1000);
      expiryTimer = window.setTimeout(evaluateAndEmit, boundedDelay);
    }
  };

  const cached = loadCachedJson<InteqalAnnouncement[]>(CACHE_KEYS.inteqal);
  if (Array.isArray(cached) && cached.length > 0) {
    latestRawDocs = cached;
    evaluateAndEmit();
  }

  const unsub = onSnapshot(
    q,
    (snap) => {
      latestRawDocs = snap.docs.map((d) => d.data() as InteqalAnnouncement);
      saveCachedJson(CACHE_KEYS.inteqal, latestRawDocs);
      evaluateAndEmit();
    },
    (err) =>
      handleReadSubscriptionError(err, OperationType.LIST, path, () => {
        const fallback = loadCachedJson<InteqalAnnouncement[]>(CACHE_KEYS.inteqal);
        latestRawDocs = Array.isArray(fallback) ? fallback : [];
        evaluateAndEmit();
      })
  );

  return () => {
    clearScheduledTimer();
    unsub();
  };
}

// Subscribe to Original Publisher's Own Inteqal Announcements (Active, Upcoming, Expired, Archived)
export function subscribeUserInteqalAnnouncements(
  uid: string,
  onData: (items: InteqalAnnouncement[]) => void,
  maxLimit = 100
): Unsubscribe {
  const path = 'inteqalAnnouncements';
  const q = query(collection(db, path), where('submittedByUid', '==', uid), limit(maxLimit));
  const syncedExpiredIds = new Set<string>();

  return onSnapshot(
    q,
    (snap) => {
      const nowMs = Date.now();
      const items = snap.docs
        .map((d) => d.data() as InteqalAnnouncement)
        .sort((a, b) => {
          const dateCmp = (b.burialDate || '').localeCompare(a.burialDate || '');
          if (dateCmp !== 0) return dateCmp;
          return (b.id || '').localeCompare(a.id || '');
        });

      onData(items);

      // Lazily persist status: 'expired' for publisher's own time-expired items when verified
      if (auth.currentUser?.uid === uid && isFirebaseUserVerified(auth.currentUser)) {
        for (const item of items) {
          if (
            item.status === 'published' &&
            isInteqalExpired(item, nowMs) &&
            !syncedExpiredIds.has(item.id)
          ) {
            syncedExpiredIds.add(item.id);
            const expiryMs = getInteqalExpiryMs(item);
            if (expiryMs !== null) {
              const expTs = Timestamp.fromMillis(expiryMs);
              void updateDoc(doc(db, 'inteqalAnnouncements', item.id), {
                status: 'expired',
                expiresAt: expTs,
                expireAt: expTs,
                updatedAt: serverTimestamp(),
              }).catch(() => {
                syncedExpiredIds.delete(item.id);
              });
            }
          }
        }
      }
    },
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to ALL Inteqal Announcements (Admin only)
export function subscribeAllInteqalAdmin(
  onData: (items: InteqalAnnouncement[]) => void,
  options?: { maxLimit?: number; onRawCount?: (count: number) => void }
): Unsubscribe {
  const path = 'inteqalAnnouncements';
  const effectiveLimit =
    typeof options?.maxLimit === 'number' && options.maxLimit > 0 ? options.maxLimit : 150;
  return onSnapshot(
    query(collection(db, path), limit(effectiveLimit)),
    (snap) => {
      options?.onRawCount?.(snap.docs.length);
      const items = snap.docs
        .map((d) => d.data() as InteqalAnnouncement)
        .sort((a, b) => {
          const aPending = a.status === 'pending' || a.moderationStatus === 'pending' ? 1 : 0;
          const bPending = b.status === 'pending' || b.moderationStatus === 'pending' ? 1 : 0;
          if (bPending !== aPending) return bPending - aPending;
          const urgentDiff = (b.isUrgent ? 1 : 0) - (a.isUrgent ? 1 : 0);
          if (urgentDiff !== 0) return urgentDiff;
          return (b.burialDate || '').localeCompare(a.burialDate || '');
        });
      onData(items);
    },
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

function extractCreatedAtMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: () => number }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  if (typeof val === 'string') {
    const parsed = Date.parse(val);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
}

export function subscribeModerationHistoryAdmin(
  onData: (items: ModerationHistoryEntry[]) => void,
  options?: { maxLimit?: number; onRawCount?: (count: number) => void }
): Unsubscribe {
  const path = 'moderationHistory';
  const effectiveLimit =
    typeof options?.maxLimit === 'number' && options.maxLimit > 0 ? options.maxLimit : 150;
  return onSnapshot(
    query(collection(db, path), limit(effectiveLimit)),
    (snap) => {
      options?.onRawCount?.(snap.docs.length);
      const items = snap.docs
        .map((d) => d.data() as ModerationHistoryEntry)
        .sort((a, b) => extractCreatedAtMs(b.createdAt) - extractCreatedAtMs(a.createdAt));
      onData(items);
    },
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

export async function recordModerationHistory(input: {
  targetType: 'event' | 'inteqal';
  targetId: string;
  targetTitle: string;
  categoryLabel?: string;
  action: ModerationActionType;
  changesSummary: string;
  actorName?: string;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) return;
  const isAdminUser = await checkIsAdmin(currentUser.uid, currentUser.email);
  if (!isAdminUser) return;

  const id = sanitizeDocId('modlog');
  const resolvedActorName = clampStr(
    input.actorName || currentUser.displayName || currentUser.email || 'Admin',
    120
  );
  const cleanCategory = clampStr(input.categoryLabel, 80);

  try {
    await setDoc(doc(db, 'moderationHistory', id), {
      id,
      targetType: input.targetType,
      targetId: clampStr(input.targetId, BLUEPRINT_LIMITS.idMax),
      targetTitle: clampStr(input.targetTitle, 160) || 'Untitled Listing',
      ...(cleanCategory ? { categoryLabel: cleanCategory } : {}),
      action: input.action,
      changesSummary: clampStr(input.changesSummary, BLUEPRINT_LIMITS.moderationSummaryMax) || input.action,
      actorUid: currentUser.uid,
      ...(resolvedActorName ? { actorName: resolvedActorName } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    console.warn('Moderation history log write failed:', err);
  }
}

export const OWNER_EMAIL = 'shiaupdatesapp@gmail.com';

export function isPlatformOwnerEmail(email: string | null | undefined): boolean {
  return (email || '').trim().toLowerCase() === OWNER_EMAIL;
}

type AccessRoleResult = { isOwner: boolean; isAdmin: boolean; effectiveRole: UserRole };
const accessRoleCache = new Map<string, { value: AccessRoleResult; expiresAt: number }>();
const accessRoleInflight = new Map<string, Promise<AccessRoleResult>>();

const userProfileMemCache = new Map<string, { value: UserProfile | null; expiresAt: number }>();
const userProfileInflight = new Map<
  string,
  Promise<{ profile: UserProfile | null; privateInfo: UserPrivateInfo | null; unavailable?: boolean }>
>();

export function invalidateUserAccessRoleCache(uid?: string): void {
  if (uid) {
    accessRoleCache.delete(uid);
    accessRoleInflight.delete(uid);
  } else {
    accessRoleCache.clear();
    accessRoleInflight.clear();
  }
}

export function invalidateUserProfileCache(uid?: string): void {
  if (uid) {
    userProfileMemCache.delete(uid);
    userProfileInflight.delete(uid);
  } else {
    userProfileMemCache.clear();
    userProfileInflight.clear();
  }
}

function setCachedUserProfile(uid: string, profile: UserProfile | null): void {
  userProfileMemCache.set(uid, {
    value: profile,
    expiresAt: Date.now() + USER_PROFILE_MEM_CACHE_TTL_MS,
  });
}

export async function getCachedUserProfile(uid: string): Promise<UserProfile | null> {
  const mem = userProfileMemCache.get(uid);
  if (mem && Date.now() < mem.expiresAt) {
    return mem.value;
  }
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    const profile = snap.exists() ? (snap.data() as UserProfile) : null;
    setCachedUserProfile(uid, profile);
    if (profile) {
      saveCachedJson(getUserProfileCacheKey(uid), profile);
    }
    return profile;
  } catch {
    return loadCachedJson<UserProfile>(getUserProfileCacheKey(uid));
  }
}

export async function checkUserAccessRole(
  uid: string,
  email: string | null | undefined
): Promise<AccessRoleResult> {
  if (isPlatformOwnerEmail(email)) {
    return { isOwner: true, isAdmin: true, effectiveRole: 'owner' };
  }
  const cached = accessRoleCache.get(uid);
  if (cached && Date.now() < cached.expiresAt) {
    return cached.value;
  }
  const inflight = accessRoleInflight.get(uid);
  if (inflight) {
    return inflight;
  }

  const path = `admins/${uid}`;
  const req = (async (): Promise<AccessRoleResult> => {
    try {
      const snap = await getDoc(doc(db, 'admins', uid));
      const hasAdminDoc = snap.exists();
      const result: AccessRoleResult = {
        isOwner: false,
        isAdmin: hasAdminDoc,
        effectiveRole: hasAdminDoc ? 'admin' : 'member',
      };
      accessRoleCache.set(uid, {
        value: result,
        expiresAt: Date.now() + ACCESS_ROLE_CACHE_TTL_MS,
      });
      return result;
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        notifyFirestoreQuotaExceeded(err);
        return { isOwner: false, isAdmin: false, effectiveRole: 'member' };
      }
      if (isFirestoreOfflineOrUnavailableError(err)) {
        return { isOwner: false, isAdmin: false, effectiveRole: 'member' };
      }
      handleFirestoreError(err, OperationType.GET, path);
    } finally {
      accessRoleInflight.delete(uid);
    }
  })();

  accessRoleInflight.set(uid, req);
  return req;
}

// Check if current user is an Admin (includes Platform Owner)
export async function checkIsAdmin(uid: string, email: string | null | undefined): Promise<boolean> {
  const access = await checkUserAccessRole(uid, email);
  return access.isAdmin;
}

export async function syncPlatformOwnerUserRole(uid: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (
    !currentUser ||
    currentUser.uid !== uid ||
    !currentUser.emailVerified ||
    !isPlatformOwnerEmail(currentUser.email)
  ) {
    return;
  }
  try {
    await updateDoc(doc(db, 'users', uid), {
      role: 'owner',
      updatedAt: serverTimestamp(),
    });
    invalidateUserProfileCache(uid);
  } catch {
    // Non-fatal if profile doc not created yet
  }
}

function getUserProfileCacheKey(uid: string): string {
  return `shia_updates_cache_user_profile_${uid}`;
}

function getUserPrivateCacheKey(uid: string): string {
  return `shia_updates_cache_user_private_${uid}`;
}

// Load or initialize User Profile + Private Info
export async function fetchUserProfileAndPrivate(
  uid: string
): Promise<{
  profile: UserProfile | null;
  privateInfo: UserPrivateInfo | null;
  unavailable?: boolean;
}> {
  const inflight = userProfileInflight.get(uid);
  if (inflight) {
    return inflight;
  }
  const req = (async () => {
    try {
      const [profileSnap, privateSnap] = await Promise.all([
        getDoc(doc(db, 'users', uid)),
        getDoc(doc(db, 'users', uid, 'private', 'info')),
      ]);
      const profile = profileSnap.exists() ? (profileSnap.data() as UserProfile) : null;
      const privateInfo = privateSnap.exists() ? (privateSnap.data() as UserPrivateInfo) : null;
      setCachedUserProfile(uid, profile);
      if (profile) {
        saveCachedJson(getUserProfileCacheKey(uid), profile);
      }
      if (privateInfo) {
        saveCachedJson(getUserPrivateCacheKey(uid), privateInfo);
      }
      return { profile, privateInfo, unavailable: false };
    } catch (err) {
      const cachedProfile = loadCachedJson<UserProfile>(getUserProfileCacheKey(uid));
      const cachedPrivate = loadCachedJson<UserPrivateInfo>(getUserPrivateCacheKey(uid));
      if (isFirestoreQuotaError(err)) {
        notifyFirestoreQuotaExceeded(err);
        return { profile: cachedProfile, privateInfo: cachedPrivate, unavailable: true };
      }
      if (isFirestoreOfflineOrUnavailableError(err)) {
        return { profile: cachedProfile, privateInfo: cachedPrivate, unavailable: true };
      }
      handleFirestoreError(err, OperationType.GET, `users/${uid}`);
    } finally {
      userProfileInflight.delete(uid);
    }
  })();
  userProfileInflight.set(uid, req);
  return req;
}

function isValidFirestoreImageUri(trimmed: string, maxLen: number): boolean {
  if (!trimmed || trimmed.length < 5 || trimmed.length > maxLen) return false;
  const isHttp = trimmed.startsWith('https://') || trimmed.startsWith('http://');
  const isRelative = trimmed.startsWith('/') && !trimmed.startsWith('//');
  const isAllowedDataUri =
    trimmed.length >= 25 &&
    (trimmed.startsWith('data:image/jpeg;base64,') ||
      trimmed.startsWith('data:image/jpg;base64,') ||
      trimmed.startsWith('data:image/png;base64,') ||
      trimmed.startsWith('data:image/webp;base64,'));
  return isHttp || isRelative || isAllowedDataUri;
}

function sanitizeUserPhotoUrl(raw: string | undefined): string | undefined {
  if (raw === undefined) return undefined;
  const trimmed = clampStr(raw, BLUEPRINT_LIMITS.userAvatarMax);
  if (!trimmed) return '';
  return isValidFirestoreImageUri(trimmed, BLUEPRINT_LIMITS.userAvatarMax) ? trimmed : '';
}

function sanitizeEventImageUrl(
  raw: string | undefined,
  maxLen: number,
  label: string
): string {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('data:') && trimmed.length > maxLen) {
    throw new Error(
      `${label} exceeds the maximum allowed size (${Math.round(maxLen / 1000)} KB). Please re-crop or choose a lighter image.`
    );
  }
  const bounded = trimmed.slice(0, maxLen);
  return isValidFirestoreImageUri(bounded, maxLen) ? bounded : '';
}

function normalizeTimeHHMM(raw: string | undefined, fallback?: string): string | undefined {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) return fallback;
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(trimmed);
  if (match) {
    const hh = Number(match[1]);
    const mm = Number(match[2]);
    if (Number.isInteger(hh) && Number.isInteger(mm) && hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59) {
      return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    }
  }
  return trimmed.length === 5 ? trimmed : fallback;
}

function isValidYyyyMmDd(val: unknown): val is string {
  return isValidCalendarDate(val);
}

function getTodayYyyyMmDd(): string {
  return getIstTodayDateStr();
}

export async function validateEventDatesBeforeSave(
  input: EventDatesPayloadInput
): Promise<void> {
  const localResult = validateEventDatesPayload({
    ...input,
    todayIst: getIstTodayDateStr(),
  });
  if (!localResult.valid) {
    throw new Error(localResult.error || 'Invalid event date selection.');
  }

  if (typeof fetch !== 'function' || typeof window === 'undefined') {
    return;
  }

  try {
    const res = await fetch('/api/events/validate-dates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind: input.kind === 'inteqal' ? 'inteqal' : 'event',
        categoryId: input.categoryId,
        categoryName: input.categoryName,
        eventDate: input.eventDate,
        endDate: input.endDate,
        expiredDate: input.expiredDate,
        burialDate: input.burialDate,
      }),
    });

    if (!res.ok) {
      let serverError = '';
      try {
        const errBody = (await res.json()) as { error?: unknown };
        if (typeof errBody?.error === 'string' && errBody.error.trim()) {
          serverError = errBody.error.trim();
        }
      } catch {
        // ignore JSON parse failure
      }
      if (res.status >= 400 && res.status < 500) {
        throw new Error(serverError || localResult.error || 'Date validation failed.');
      }
    }
  } catch (err) {
    if (err instanceof Error && !(err instanceof TypeError)) {
      throw err;
    }
    // Network unreachable: local IST validation above already ran.
  }
}

function buildLegacyEventRepairPatch(
  eventId: string,
  existing: Partial<CommunityEvent> | Record<string, unknown> | null | undefined
): Record<string, unknown> {
  if (!existing) return {};
  const patch: Record<string, unknown> = {};
  const rec = existing as Record<string, unknown>;

  if (rec.id !== eventId) {
    patch.id = eventId;
  }
  if (!(rec.createdAt instanceof Timestamp)) {
    patch.createdAt = serverTimestamp();
  }

  const safeYes = typeof rec.yesCount === 'number' && Number.isInteger(rec.yesCount) && rec.yesCount >= 0 ? rec.yesCount : 0;
  const safeNo = typeof rec.noCount === 'number' && Number.isInteger(rec.noCount) && rec.noCount >= 0 ? rec.noCount : 0;
  const safeMaybe = typeof rec.maybeCount === 'number' && Number.isInteger(rec.maybeCount) && rec.maybeCount >= 0 ? rec.maybeCount : 0;
  if (rec.yesCount !== safeYes) patch.yesCount = safeYes;
  if (rec.noCount !== safeNo) patch.noCount = safeNo;
  if (rec.maybeCount !== safeMaybe) patch.maybeCount = safeMaybe;
  if (typeof rec.totalResponses !== 'number' || !Number.isInteger(rec.totalResponses) || rec.totalResponses < 0) {
    patch.totalResponses = safeYes + safeNo + safeMaybe;
  }
  if (typeof rec.foodAvailable !== 'boolean') {
    patch.foodAvailable = false;
  }

  const rawTitle = typeof rec.title === 'string' ? rec.title.trim() : '';
  if (rawTitle.length < 3 || rawTitle.length > BLUEPRINT_LIMITS.titleMax) {
    patch.title = (rawTitle || 'Community Event').padEnd(3, '.').slice(0, BLUEPRINT_LIMITS.titleMax);
  }
  const rawDesc = typeof rec.description === 'string' ? rec.description.trim() : '';
  if (rawDesc.length < 10 || rawDesc.length > BLUEPRINT_LIMITS.descriptionMax) {
    const baseDesc = rawDesc || `${rawTitle || 'Community Event'} details.`;
    patch.description = baseDesc.length >= 10
      ? baseDesc.slice(0, BLUEPRINT_LIMITS.descriptionMax)
      : `${baseDesc} — Shia Updates event.`.slice(0, BLUEPRINT_LIMITS.descriptionMax);
  }

  const safeEventDate = isValidYyyyMmDd(rec.eventDate) ? rec.eventDate.trim() : getTodayYyyyMmDd();
  if (rec.eventDate !== safeEventDate) {
    patch.eventDate = safeEventDate;
  }

  const rawCatId = typeof rec.categoryId === 'string' ? rec.categoryId : '';
  const rawCatName =
    typeof rec.categoryName === 'string'
      ? rec.categoryName
      : typeof rec.category === 'string'
      ? rec.category
      : '';
  const rawSub = typeof rec.subcategory === 'string' ? rec.subcategory : '';

  if (isLegacyFatehaCategoryLike(rawCatId, rawCatName)) {
    patch.categoryId = ESAL_E_SAWAB_CATEGORY_ID;
    patch.categoryName = 'Esal E Sawab';
    patch.category = 'Esal E Sawab';
    patch.subcategory = mapLegacyFatehaSubcategory(rawSub);
    patch.imageType = rec.imageType === 'landscape' ? 'landscape' : 'portrait';
  } else if (isLegacySehriCategoryLike(rawCatId, rawCatName)) {
    patch.categoryId = RAMZAN_CATEGORY_ID;
    patch.categoryName = 'Ramzan';
    patch.category = 'Ramzan';
    patch.subcategory = 'Sehri';
  } else if (isLegacyIftarCategoryLike(rawCatId, rawCatName)) {
    patch.categoryId = RAMZAN_CATEGORY_ID;
    patch.categoryName = 'Ramzan';
    patch.category = 'Ramzan';
    patch.subcategory = 'Iftaar';
  }

  const effectiveCatId = (patch.categoryId as string) || rawCatId;
  const effectiveCatName = (patch.categoryName as string) || rawCatName;

  if (isFatehaCategoryLike(effectiveCatId, effectiveCatName)) {
    if (!isValidYyyyMmDd(rec.expiredDate)) {
      patch.expiredDate = safeEventDate;
    }
  } else {
    const normalizedStart = normalizeTimeHHMM(typeof rec.startTime === 'string' ? rec.startTime : undefined, '19:30');
    if (rec.startTime !== normalizedStart) patch.startTime = normalizedStart;
    if ('endTime' in rec) {
      const normalizedEnd = normalizeTimeHHMM(typeof rec.endTime === 'string' ? rec.endTime : undefined);
      if (!normalizedEnd) {
        patch.endTime = deleteField();
      } else if (rec.endTime !== normalizedEnd) {
        patch.endTime = normalizedEnd;
      }
    }
  }

  if ('posterUrl' in rec && (typeof rec.posterUrl !== 'string' || !isValidFirestoreImageUri(rec.posterUrl, BLUEPRINT_LIMITS.eventPosterMax))) {
    patch.posterUrl = deleteField();
  }
  if ('deceasedPhoto' in rec && (typeof rec.deceasedPhoto !== 'string' || !isValidFirestoreImageUri(rec.deceasedPhoto, BLUEPRINT_LIMITS.deceasedPhotoMax))) {
    patch.deceasedPhoto = deleteField();
  }
  if ('deceasedGender' in rec && rec.deceasedGender !== 'male' && rec.deceasedGender !== 'female') {
    patch.deceasedGender = deleteField();
  }
  if ('endDate' in rec && (typeof rec.endDate !== 'string' || rec.endDate.length > 10)) {
    patch.endDate = deleteField();
  }
  if ('madhkhwanNames' in rec && (!Array.isArray(rec.madhkhwanNames) || rec.madhkhwanNames.length === 0)) {
    patch.madhkhwanNames = deleteField();
  }
  if ('nauhakhwanNames' in rec && (!Array.isArray(rec.nauhakhwanNames) || rec.nauhakhwanNames.length === 0)) {
    patch.nauhakhwanNames = deleteField();
  }
  if ('anjumanGroups' in rec && (!Array.isArray(rec.anjumanGroups) || rec.anjumanGroups.length === 0)) {
    patch.anjumanGroups = deleteField();
  }
  if ('paymentReference' in rec && (typeof rec.paymentReference !== 'string' || rec.paymentReference.length < 6 || rec.paymentReference.length > 64)) {
    patch.paymentReference = deleteField();
  }
  if (typeof rec.paymentAmountInr === 'number' && !Number.isInteger(rec.paymentAmountInr)) {
    patch.paymentAmountInr = Math.min(100000, Math.max(0, Math.round(rec.paymentAmountInr)));
  }
  if (typeof rec.paymentSubtotalInr === 'number' && !Number.isInteger(rec.paymentSubtotalInr)) {
    patch.paymentSubtotalInr = Math.min(100000, Math.max(0, Math.round(rec.paymentSubtotalInr)));
  }
  if (typeof rec.paymentTaxInr === 'number' && !Number.isInteger(rec.paymentTaxInr)) {
    patch.paymentTaxInr = Math.min(50000, Math.max(0, Math.round(rec.paymentTaxInr)));
  }

  if (!(rec.endDateTime instanceof Timestamp) || !(rec.expireAt instanceof Timestamp)) {
    const endMs = computeEventEndDateTimeMs({
      categoryId: effectiveCatId,
      categoryName: effectiveCatName,
      eventDate: safeEventDate,
      endDate: typeof rec.endDate === 'string' ? rec.endDate : undefined,
      fatehaDays: typeof rec.fatehaDays === 'number' ? rec.fatehaDays : undefined,
      startTime: (patch.startTime as string) || (typeof rec.startTime === 'string' ? rec.startTime : undefined),
      endTime: (patch.endTime as string) || (typeof rec.endTime === 'string' ? rec.endTime : undefined),
      status: (rec.status as CommunityEvent['status']) || 'published',
    });
    if (endMs !== null) {
      if (!(rec.endDateTime instanceof Timestamp)) {
        patch.endDateTime = Timestamp.fromMillis(endMs);
      }
      if (!(rec.expireAt instanceof Timestamp)) {
        patch.expireAt = Timestamp.fromMillis(endMs + 24 * 60 * 60 * 1000);
      }
    }
  }

  return patch;
}

const VALID_USER_PROFILE_ROLES: ReadonlySet<UserRole> = new Set([
  'member',
  'organizer',
  'admin',
  'owner',
]);

const VALID_USER_PROFILE_KEYS: ReadonlySet<string> = new Set([
  'uid',
  'displayName',
  'photoUrl',
  'city',
  'location',
  'preferredLanguage',
  'gender',
  'dateOfBirth',
  'preferredAudience',
  'role',
  'isActive',
  'dailySubmissionLimit',
  'isVerifiedOrganizer',
  'textSizePreference',
  'calendarDigitMode',
  'calendarShowHijri',
  'country',
  'email',
  'mobileNumber',
  'createdAt',
  'updatedAt',
]);

const REQUIRED_USER_PROFILE_KEYS: readonly string[] = [
  'uid',
  'displayName',
  'city',
  'preferredLanguage',
  'gender',
  'preferredAudience',
  'role',
  'isActive',
  'createdAt',
  'updatedAt',
];

const VALID_PRIVATE_INFO_KEYS: ReadonlySet<string> = new Set([
  'uid',
  'email',
  'mobileNumber',
  'notificationsEnabled',
  'cityAlerts',
  'eventReminders',
  'privacyShowProfileToOrganizers',
  'updatedAt',
]);

const REQUIRED_PRIVATE_INFO_KEYS: readonly string[] = [
  'uid',
  'email',
  'notificationsEnabled',
  'cityAlerts',
  'eventReminders',
  'privacyShowProfileToOrganizers',
  'updatedAt',
];

export async function createOrUpdateUserProfile(
  uid: string,
  profileInput: Omit<UserProfile, 'uid' | 'role' | 'isActive' | 'createdAt' | 'updatedAt'>,
  privateInput: Omit<UserPrivateInfo, 'uid' | 'updatedAt'>,
  _isNewProfile?: boolean
): Promise<void> {
  const userRef = doc(db, 'users', uid);
  const privateRef = doc(db, 'users', uid, 'private', 'info');

  const cleanPhotoUrl = sanitizeUserPhotoUrl(profileInput.photoUrl);
  const cleanLocation =
    profileInput.location !== undefined ? clampStr(profileInput.location, 160) : undefined;
  const cleanDob =
    profileInput.dateOfBirth === undefined
      ? undefined
      : isValidYyyyMmDd(profileInput.dateOfBirth)
      ? profileInput.dateOfBirth.trim()
      : '';
  const rawCity = clampStr(profileInput.city, 80);
  const safeCity = rawCity.length >= 2 ? rawCity : 'Mumbai';
  const safeDisplayName = clampStr(profileInput.displayName, 100) || 'Community Member';
  const safeLang =
    profileInput.preferredLanguage === 'hi' ||
    profileInput.preferredLanguage === 'ur' ||
    profileInput.preferredLanguage === 'hinglish'
      ? profileInput.preferredLanguage
      : 'en';
  const safeGender =
    profileInput.gender === 'male' || profileInput.gender === 'female'
      ? profileInput.gender
      : 'prefer_not_to_say';
  const safeAudience =
    profileInput.preferredAudience === 'women' ||
    profileInput.preferredAudience === 'men' ||
    profileInput.preferredAudience === 'both'
      ? profileInput.preferredAudience
      : 'all';

  const safeEmail = clampStr(privateInput.email, 160);
  const safeMobile = clampStr(privateInput.mobileNumber, 24);

  const isCallerVerifiedOwner = Boolean(
    auth.currentUser?.uid === uid &&
      auth.currentUser?.emailVerified &&
      isPlatformOwnerEmail(auth.currentUser?.email)
  );

  try {
    const [existingUserSnap, existingPrivateSnap] = await Promise.all([
      getDoc(userRef),
      getDoc(privateRef),
    ]);

    const privatePayload = {
      uid,
      email: safeEmail,
      ...(safeMobile ? { mobileNumber: safeMobile } : {}),
      notificationsEnabled: Boolean(privateInput.notificationsEnabled),
      cityAlerts: Boolean(privateInput.cityAlerts),
      eventReminders: Boolean(privateInput.eventReminders),
      privacyShowProfileToOrganizers: Boolean(privateInput.privacyShowProfileToOrganizers),
      updatedAt: serverTimestamp(),
    };

    const safeTextSize: TextSizePreference | undefined =
      profileInput.textSizePreference === 'normal' ||
      profileInput.textSizePreference === 'large' ||
      profileInput.textSizePreference === 'xlarge'
        ? profileInput.textSizePreference
        : undefined;
    const safeDigitMode: CalendarDigitMode | undefined =
      profileInput.calendarDigitMode === 'urdu' || profileInput.calendarDigitMode === 'english'
        ? profileInput.calendarDigitMode
        : undefined;
    const safeShowHijri: boolean | undefined =
      typeof profileInput.calendarShowHijri === 'boolean'
        ? profileInput.calendarShowHijri
        : undefined;

    if (!existingUserSnap.exists()) {
      const newProfilePayload = {
        uid,
        displayName: safeDisplayName,
        ...(cleanPhotoUrl ? { photoUrl: cleanPhotoUrl } : {}),
        city: safeCity,
        ...(cleanLocation ? { location: cleanLocation } : {}),
        preferredLanguage: safeLang,
        gender: safeGender,
        ...(cleanDob ? { dateOfBirth: cleanDob } : {}),
        preferredAudience: safeAudience,
        ...(safeTextSize ? { textSizePreference: safeTextSize } : {}),
        ...(safeDigitMode ? { calendarDigitMode: safeDigitMode } : {}),
        ...(safeShowHijri !== undefined ? { calendarShowHijri: safeShowHijri } : {}),
        role: isCallerVerifiedOwner ? 'owner' : 'member',
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (!existingPrivateSnap.exists()) {
        const batch = writeBatch(db);
        batch.set(userRef, newProfilePayload);
        batch.set(privateRef, privatePayload);
        await batch.commit();
      } else {
        await setDoc(userRef, newProfilePayload);
        await setDoc(privateRef, privatePayload);
      }
      return;
    }

    const existingData = existingUserSnap.data() as Record<string, unknown>;
    const existingKeys = Object.keys(existingData);
    const hasAllRequiredProfileKeys = REQUIRED_USER_PROFILE_KEYS.every((k) => k in existingData);
    const hasOnlyAllowedProfileKeys = existingKeys.every((k) => VALID_USER_PROFILE_KEYS.has(k));
    const existingRole =
      typeof existingData.role === 'string' && VALID_USER_PROFILE_ROLES.has(existingData.role as UserRole)
        ? (existingData.role as UserRole)
        : null;
    const hasValidCreatedAt = existingData.createdAt instanceof Timestamp;
    const hasValidIsActive = typeof existingData.isActive === 'boolean';
    const hasValidUid = existingData.uid === uid;

    if (
      hasAllRequiredProfileKeys &&
      hasOnlyAllowedProfileKeys &&
      existingRole !== null &&
      hasValidCreatedAt &&
      hasValidIsActive &&
      hasValidUid
    ) {
      await updateDoc(userRef, {
        displayName: safeDisplayName,
        ...(cleanPhotoUrl !== undefined
          ? { photoUrl: cleanPhotoUrl ? cleanPhotoUrl : deleteField() }
          : {}),
        city: safeCity,
        ...(cleanLocation !== undefined
          ? { location: cleanLocation ? cleanLocation : deleteField() }
          : {}),
        preferredLanguage: safeLang,
        gender: safeGender,
        ...(cleanDob !== undefined
          ? { dateOfBirth: cleanDob ? cleanDob : deleteField() }
          : {}),
        preferredAudience: safeAudience,
        ...(safeTextSize ? { textSizePreference: safeTextSize } : {}),
        ...(safeDigitMode ? { calendarDigitMode: safeDigitMode } : {}),
        ...(safeShowHijri !== undefined ? { calendarShowHijri: safeShowHijri } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      const preservedPhotoUrl =
        cleanPhotoUrl !== undefined
          ? cleanPhotoUrl
          : typeof existingData.photoUrl === 'string'
          ? sanitizeUserPhotoUrl(existingData.photoUrl)
          : undefined;
      const preservedLocation =
        cleanLocation !== undefined
          ? cleanLocation
          : typeof existingData.location === 'string'
          ? clampStr(existingData.location, 160)
          : undefined;
      const preservedDob =
        cleanDob !== undefined
          ? cleanDob
          : isValidYyyyMmDd(existingData.dateOfBirth)
          ? existingData.dateOfBirth.trim()
          : undefined;
      const preservedTextSize =
        safeTextSize ??
        (existingData.textSizePreference === 'normal' ||
        existingData.textSizePreference === 'large' ||
        existingData.textSizePreference === 'xlarge'
          ? existingData.textSizePreference
          : undefined);
      const preservedDigitMode =
        safeDigitMode ??
        (existingData.calendarDigitMode === 'urdu' || existingData.calendarDigitMode === 'english'
          ? existingData.calendarDigitMode
          : undefined);
      const preservedShowHijri =
        safeShowHijri !== undefined
          ? safeShowHijri
          : typeof existingData.calendarShowHijri === 'boolean'
          ? existingData.calendarShowHijri
          : undefined;
      const preservedDailyLimit =
        typeof existingData.dailySubmissionLimit === 'number' &&
        Number.isInteger(existingData.dailySubmissionLimit) &&
        existingData.dailySubmissionLimit >= 1 &&
        existingData.dailySubmissionLimit <= 100
          ? existingData.dailySubmissionLimit
          : undefined;
      const preservedVerifiedOrganizer =
        typeof existingData.isVerifiedOrganizer === 'boolean'
          ? existingData.isVerifiedOrganizer
          : undefined;

      await setDoc(userRef, {
        uid,
        displayName: safeDisplayName,
        ...(preservedPhotoUrl ? { photoUrl: preservedPhotoUrl } : {}),
        city: safeCity,
        ...(preservedLocation ? { location: preservedLocation } : {}),
        preferredLanguage: safeLang,
        gender: safeGender,
        ...(preservedDob ? { dateOfBirth: preservedDob } : {}),
        preferredAudience: safeAudience,
        ...(preservedDailyLimit !== undefined ? { dailySubmissionLimit: preservedDailyLimit } : {}),
        ...(preservedVerifiedOrganizer !== undefined
          ? { isVerifiedOrganizer: preservedVerifiedOrganizer }
          : {}),
        ...(preservedTextSize ? { textSizePreference: preservedTextSize } : {}),
        ...(preservedDigitMode ? { calendarDigitMode: preservedDigitMode } : {}),
        ...(preservedShowHijri !== undefined ? { calendarShowHijri: preservedShowHijri } : {}),
        role: existingRole || (isCallerVerifiedOwner ? 'owner' : 'member'),
        isActive: hasValidIsActive ? (existingData.isActive as boolean) : true,
        createdAt: hasValidCreatedAt ? existingData.createdAt : serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (existingPrivateSnap.exists()) {
      const privData = existingPrivateSnap.data() as Record<string, unknown>;
      const privKeys = Object.keys(privData);
      const privValid =
        REQUIRED_PRIVATE_INFO_KEYS.every((k) => k in privData) &&
        privKeys.every((k) => VALID_PRIVATE_INFO_KEYS.has(k)) &&
        privData.uid === uid;
      if (privValid) {
        await updateDoc(privateRef, {
          email: safeEmail,
          ...(safeMobile ? { mobileNumber: safeMobile } : { mobileNumber: deleteField() }),
          notificationsEnabled: Boolean(privateInput.notificationsEnabled),
          cityAlerts: Boolean(privateInput.cityAlerts),
          eventReminders: Boolean(privateInput.eventReminders),
          privacyShowProfileToOrganizers: Boolean(privateInput.privacyShowProfileToOrganizers),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(privateRef, privatePayload);
      }
    } else {
      await setDoc(privateRef, privatePayload);
    }
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      notifyFirestoreQuotaExceeded(err);
      throw new Error(
        'Daily database quota reached. Your profile changes could not be saved right now.'
      );
    }
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
  }
}

export async function fetchPublishedCmsPage(
  pageId: 'about' | 'contact' | 'terms' | 'privacy'
): Promise<AdminCmsPageRecord | null> {
  const fallback = INITIAL_CMS_PAGES.find((p) => p.id === pageId) ?? null;
  const cacheKey = `shia_updates_cache_cms_${pageId}`;
  try {
    const snap = await getDoc(doc(db, 'cmsPages', pageId));
    if (snap.exists()) {
      const data = snap.data() as Record<string, unknown>;
      if (data.isPublished === true) {
        const record: AdminCmsPageRecord = {
          id: pageId,
          title: typeof data.title === 'string' && data.title.trim() ? data.title : fallback?.title || pageId,
          summary: typeof data.summary === 'string' ? data.summary : fallback?.summary || '',
          content: typeof data.content === 'string' && data.content.trim() ? data.content : fallback?.content || '',
          isPublished: true,
          updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : fallback?.updatedBy,
          updatedAt:
            typeof data.updatedAt === 'string'
              ? data.updatedAt
              : fallback?.updatedAt || new Date().toISOString(),
        };
        saveCachedJson(cacheKey, record);
        return record;
      }
    }
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      notifyFirestoreQuotaExceeded(err);
    }
  }
  return loadCachedJson<AdminCmsPageRecord>(cacheKey) ?? fallback;
}

export async function deleteOwnUserAccountData(uid: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== uid) {
    throw new Error('Authentication mismatch. Please sign in again.');
  }
  if (isPlatformOwnerEmail(currentUser.email)) {
    throw new Error('Platform Owner accounts cannot be deleted from self-service settings.');
  }
  try {
    const readNotifsSnap = await getDocs(collection(db, 'users', uid, 'readNotifications'));
    const batch = writeBatch(db);
    for (const d of readNotifsSnap.docs) {
      batch.delete(d.ref);
    }
    batch.delete(doc(db, 'users', uid, 'private', 'info'));
    batch.delete(doc(db, 'users', uid));
    await batch.commit();
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(getUserProfileCacheKey(uid));
        window.localStorage.removeItem(getUserPrivateCacheKey(uid));
      } catch {
        // Ignore storage removal errors
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }
}

// Atomic Attendance Submission (Prevents duplicate RSVPs + keeps counts real-time)
export async function submitEventAttendance(
  eventId: string,
  userId: string,
  newStatus: AttendanceStatus,
  userName?: string
): Promise<void> {
  const attendanceId = `${eventId}_${userId}`;
  const eventRef = doc(db, 'events', eventId);
  const attendanceRef = doc(db, 'attendance', attendanceId);
  const cleanUserName = clampStr(userName || auth.currentUser?.displayName || '', 120);

  try {
    await runTransaction(db, async (tx) => {
      const eventSnap = await tx.get(eventRef);
      if (!eventSnap.exists()) {
        throw new Error('Event does not exist.');
      }
      const ev = eventSnap.data() as CommunityEvent;
      const attSnap = await tx.get(attendanceRef);

      let yes = ev.yesCount ?? 0;
      let no = ev.noCount ?? 0;
      let maybe = ev.maybeCount ?? 0;

      if (attSnap.exists()) {
        const prevAtt = attSnap.data() as EventAttendance;
        const prev = prevAtt.status;
        const shouldRefreshName = Boolean(cleanUserName && prevAtt.userName !== cleanUserName);
        if (prev === newStatus && !shouldRefreshName) return; // Idempotent no-op
        if (prev !== newStatus) {
          if (prev === 'yes') yes = Math.max(0, yes - 1);
          if (prev === 'no') no = Math.max(0, no - 1);
          if (prev === 'maybe') maybe = Math.max(0, maybe - 1);

          if (newStatus === 'yes') yes += 1;
          if (newStatus === 'no') no += 1;
          if (newStatus === 'maybe') maybe += 1;
        }

        tx.update(attendanceRef, {
          status: newStatus,
          ...(cleanUserName ? { userName: cleanUserName } : {}),
          updatedAt: serverTimestamp(),
        });
      } else {
        if (newStatus === 'yes') yes += 1;
        if (newStatus === 'no') no += 1;
        if (newStatus === 'maybe') maybe += 1;

        tx.set(attendanceRef, {
          id: attendanceId,
          eventId,
          userId,
          organizerId: ev.organizerId,
          status: newStatus,
          ...(cleanUserName ? { userName: cleanUserName } : {}),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      tx.update(eventRef, {
        yesCount: yes,
        noCount: no,
        maybeCount: maybe,
        totalResponses: yes + no + maybe,
        updatedAt: serverTimestamp(),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `attendance/${attendanceId}`);
  }
}

export async function submitListingReport(input: {
  targetType: 'event' | 'inteqal';
  targetId: string;
  targetTitle: string;
  targetCity?: string;
  reason: ReportReason;
  details?: string;
  reporterName?: string;
}): Promise<{ reportCount: number; autoFlaggedForReview: boolean }> {
  const reportMessages = getTranslations('en').commonMisc;
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error(reportMessages.reportSignInRequired);
  }

  const targetId = clampStr(input.targetId, BLUEPRINT_LIMITS.idMax);
  if (!targetId) {
    throw new Error('Invalid listing ID.');
  }
  const reportId = `${input.targetType}_${targetId}_${currentUser.uid}`;
  if (reportId.length > BLUEPRINT_LIMITS.idMax) {
    throw new Error('Unable to create report ID for this listing.');
  }

  const collectionName = input.targetType === 'event' ? 'events' : 'inteqalAnnouncements';
  const targetRef = doc(db, collectionName, targetId);
  const reportRef = doc(db, 'reports', reportId);

  const cleanTitle =
    clampStr(input.targetTitle, BLUEPRINT_LIMITS.reportTargetTitleMax) || 'Community Listing';
  const cleanCity = clampStr(input.targetCity, BLUEPRINT_LIMITS.cityMax);
  const cleanDetails = clampStr(input.details, BLUEPRINT_LIMITS.reportDetailsMax);
  const cleanReporterName = clampStr(
    input.reporterName || currentUser.displayName || currentUser.email || '',
    120
  );

  try {
    return await runTransaction(db, async (tx) => {
      const existingReport = await tx.get(reportRef);
      if (existingReport.exists()) {
        throw new Error(reportMessages.reportAlreadySubmitted);
      }

      const targetSnap = await tx.get(targetRef);
      if (!targetSnap.exists()) {
        throw new Error(reportMessages.reportUnavailable);
      }

      const raw = targetSnap.data() as Record<string, unknown>;
      const currentCount =
        typeof raw.reportCount === 'number' &&
        Number.isInteger(raw.reportCount) &&
        raw.reportCount >= 0
          ? raw.reportCount
          : 0;
      const nextCount = currentCount + 1;
      const autoFlaggedForReview = nextCount >= 3;

      tx.set(reportRef, {
        id: reportId,
        targetType: input.targetType,
        targetId,
        targetTitle: cleanTitle,
        ...(cleanCity ? { targetCity: cleanCity } : {}),
        reporterUid: currentUser.uid,
        ...(cleanReporterName ? { reporterName: cleanReporterName } : {}),
        reason: input.reason,
        ...(cleanDetails ? { details: cleanDetails } : {}),
        status: 'open',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (input.targetType === 'event') {
        tx.update(
          targetRef,
          autoFlaggedForReview
            ? {
                reportCount: nextCount,
                moderationStatus: 'pending',
                updatedAt: serverTimestamp(),
              }
            : {
                reportCount: nextCount,
                updatedAt: serverTimestamp(),
              }
        );
      } else {
        tx.update(
          targetRef,
          autoFlaggedForReview
            ? {
                reportCount: nextCount,
                status: 'pending',
                moderationStatus: 'pending',
                updatedAt: serverTimestamp(),
              }
            : {
                reportCount: nextCount,
                updatedAt: serverTimestamp(),
              }
        );
      }

      return { reportCount: nextCount, autoFlaggedForReview };
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message === reportMessages.reportAlreadySubmitted ||
        err.message === reportMessages.reportUnavailable ||
        err.message === reportMessages.reportSignInRequired ||
        err.message.includes('sign in'))
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.WRITE, `reports/${reportId}`);
    throw err;
  }
}

export function subscribeListingReportsAdmin(
  onData: (items: ListingReport[]) => void,
  options?: { maxLimit?: number; onRawCount?: (count: number) => void }
): Unsubscribe {
  const path = 'reports';
  const effectiveLimit =
    typeof options?.maxLimit === 'number' && options.maxLimit > 0 ? options.maxLimit : 200;
  return onSnapshot(
    query(collection(db, path), limit(effectiveLimit)),
    (snap) => {
      options?.onRawCount?.(snap.docs.length);
      const items = snap.docs
        .map((d) => d.data() as ListingReport)
        .sort((a, b) => extractCreatedAtMs(b.createdAt) - extractCreatedAtMs(a.createdAt));
      onData(items);
    },
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

export async function adminResolveListingReport(input: {
  targetType: 'event' | 'inteqal';
  targetId: string;
  action: 'hide' | 'delete' | 'dismiss';
  resolutionNote?: string;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error('Please sign in as a verified Admin to resolve reports.');
  }

  const targetId = clampStr(input.targetId, BLUEPRINT_LIMITS.idMax);
  const collectionName = input.targetType === 'event' ? 'events' : 'inteqalAnnouncements';
  const targetRef = doc(db, collectionName, targetId);
  const cleanNote = clampStr(input.resolutionNote, BLUEPRINT_LIMITS.reportResolutionNoteMax);

  try {
    const [targetSnap, reportsSnap] = await Promise.all([
      getDoc(targetRef),
      getDocs(query(collection(db, 'reports'), where('targetId', '==', targetId))),
    ]);

    const existingTitle = targetSnap.exists()
      ? input.targetType === 'event'
        ? (targetSnap.data() as CommunityEvent).title
        : (targetSnap.data() as InteqalAnnouncement).deceasedName
      : 'Reported Listing';

    const batch = writeBatch(db);

    if (targetSnap.exists()) {
      if (input.action === 'delete') {
        if (input.targetType === 'event' && targetSnap.exists()) {
          const evData = targetSnap.data() as CommunityEvent;
          await cascadeDeleteEventRelations(targetId, {
            privateToken: evData.privateToken,
            includeAdminRecords: true,
          });
          await deleteListingStoragePhotos([
            evData.imageUrl,
            evData.posterUrl,
            evData.thumbnailUrl,
            evData.deceasedPhoto,
          ]);
        } else if (input.targetType === 'inteqal' && targetSnap.exists()) {
          const intData = targetSnap.data() as InteqalAnnouncement;
          await cascadeDeleteInteqalRelations(targetId);
          await deleteListingStoragePhotos([
            intData.photoUrl,
            intData.imageUrl,
            intData.thumbnailUrl,
          ]);
        }
        batch.delete(targetRef);
      } else if (input.action === 'hide') {
        if (input.targetType === 'event') {
          const evData = targetSnap.data() as CommunityEvent;
          const legacyPatch = buildLegacyEventRepairPatch(targetId, evData);
          batch.update(targetRef, {
            ...legacyPatch,
            status: 'cancelled',
            moderationStatus: 'rejected',
            ...(evData.visibility === 'private' ? { inviteLinkActive: false } : {}),
            rejectionReason: cleanNote || 'Hidden by Admin following community reports.',
            updatedAt: serverTimestamp(),
          });
          if (evData.visibility === 'private' && evData.privateToken && evData.privateToken.length >= 16) {
            batch.update(doc(db, 'privateInvites', evData.privateToken), {
              isActive: false,
              updatedAt: serverTimestamp(),
            });
          }
        } else {
          batch.update(targetRef, {
            status: 'rejected',
            moderationStatus: 'rejected',
            rejectionReason: cleanNote || 'Hidden by Admin following community reports.',
            updatedAt: serverTimestamp(),
          });
        }
      } else {
        if (input.targetType === 'event') {
          const evData = targetSnap.data() as CommunityEvent;
          const legacyPatch = buildLegacyEventRepairPatch(targetId, evData);
          const restoredModeration: ModerationStatus =
            evData.visibility === 'private' ? 'private_live' : 'approved';
          batch.update(targetRef, {
            ...legacyPatch,
            moderationStatus: restoredModeration,
            reportCount: 0,
            rejectionReason: deleteField(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const item = targetSnap.data() as InteqalAnnouncement;
          const expMs = getInteqalExpiryMs(item);
          const nextStatus: InteqalAnnouncement['status'] =
            expMs !== null && Date.now() >= expMs ? 'expired' : 'published';
          batch.update(targetRef, {
            status: nextStatus,
            moderationStatus: 'approved',
            reportCount: 0,
            rejectionReason: deleteField(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    const nextReportStatus: ListingReport['status'] =
      input.action === 'dismiss' ? 'dismissed' : 'resolved';
    const resolvedAction: ListingReport['resolvedAction'] =
      input.action === 'hide' ? 'hidden' : input.action === 'delete' ? 'deleted' : 'dismissed';

    for (const rDoc of reportsSnap.docs) {
      const rData = rDoc.data() as ListingReport;
      if (rData.targetType !== input.targetType || rData.status !== 'open') continue;
      batch.update(rDoc.ref, {
        status: nextReportStatus,
        resolvedAction,
        ...(cleanNote ? { resolutionNote: cleanNote } : {}),
        resolvedByUid: currentUser.uid,
        resolvedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    const modAction: ModerationActionType =
      input.action === 'delete'
        ? 'deleted'
        : input.action === 'hide'
        ? 'rejected'
        : 'approved';
    await recordModerationHistory({
      targetType: input.targetType,
      targetId,
      targetTitle: existingTitle || 'Reported Listing',
      categoryLabel: input.targetType === 'inteqal' ? 'Inteqal (Reports)' : 'Event (Reports)',
      action: modAction,
      changesSummary:
        input.action === 'delete'
          ? `Deleted reported listing from Admin Reports.${cleanNote ? ` Note: ${cleanNote}` : ''}`
          : input.action === 'hide'
          ? `Hidden reported listing from public feeds.${cleanNote ? ` Note: ${cleanNote}` : ''}`
          : `Dismissed open reports and kept listing live.${cleanNote ? ` Note: ${cleanNote}` : ''}`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `reports/${input.targetType}_${targetId}`);
  }
}

const privateContactCache = new Map<string, string>();
const privateContactInflight = new Map<string, Promise<string | null>>();

export type PrivateContactTarget = 'event' | 'inteqal' | 'banner' | 'promotion';

function getPrivateContactCollection(targetType: PrivateContactTarget): string {
  switch (targetType) {
    case 'event':
      return 'events';
    case 'inteqal':
      return 'inteqalAnnouncements';
    case 'banner':
      return 'banners';
    case 'promotion':
      return 'businessPromotions';
  }
}

export function getPrivateContactDocRef(targetType: PrivateContactTarget, id: string) {
  return doc(
    db,
    getPrivateContactCollection(targetType),
    id,
    'private',
    'contact'
  );
}

export function getCachedListingPrivateContact(
  targetType: PrivateContactTarget,
  id: string
): string | null {
  return privateContactCache.get(`${targetType}:${id}`) ?? null;
}

export function primePrivateContactCache(
  targetType: PrivateContactTarget,
  id: string,
  contactNumber: string
): void {
  const clean = contactNumber.trim();
  if (clean) {
    privateContactCache.set(`${targetType}:${id}`, clean);
  }
}

export function clearPrivateContactCache(
  targetType: PrivateContactTarget,
  id: string
): void {
  privateContactCache.delete(`${targetType}:${id}`);
}

export async function fetchListingPrivateContact(
  targetType: PrivateContactTarget,
  id: string,
  options: { forceRefresh?: boolean; legacyFallback?: string } = {}
): Promise<string | null> {
  if (!id || !BLUEPRINT_LIMITS.idPattern.test(id)) return null;
  const cacheKey = `${targetType}:${id}`;
  if (!options.forceRefresh && privateContactCache.has(cacheKey)) {
    return privateContactCache.get(cacheKey) || null;
  }
  if (!options.forceRefresh && privateContactInflight.has(cacheKey)) {
    return privateContactInflight.get(cacheKey)!;
  }

  const req = (async () => {
    try {
      if (auth.currentUser) {
        const snap = await getDoc(getPrivateContactDocRef(targetType, id));
        if (snap.exists()) {
          const data = snap.data() as Partial<PrivateContactRecord>;
          const num = typeof data.contactNumber === 'string' ? data.contactNumber.trim() : '';
          if (num) {
            privateContactCache.set(cacheKey, num);
            return num;
          }
        }
      }
      const fallback = options.legacyFallback?.trim() || '';
      if (fallback) {
        privateContactCache.set(cacheKey, fallback);
        return fallback;
      }
      return null;
    } catch (err) {
      if (isFirestoreQuotaError(err)) {
        notifyFirestoreQuotaExceeded(err);
      }
      const fallback = options.legacyFallback?.trim() || '';
      return fallback || null;
    } finally {
      privateContactInflight.delete(cacheKey);
    }
  })();

  privateContactInflight.set(cacheKey, req);
  return req;
}

export async function fetchPrivateContactsMap(
  targetType: PrivateContactTarget,
  items: Array<{ id: string; legacyContact?: string | null }>
): Promise<Record<string, string>> {
  const result: Record<string, string> = {};
  if (!auth.currentUser || items.length === 0) return result;

  const missing: Array<{ id: string; legacyContact?: string | null }> = [];
  for (const item of items) {
    if (!item.id || !BLUEPRINT_LIMITS.idPattern.test(item.id)) continue;
    const cached = privateContactCache.get(`${targetType}:${item.id}`);
    if (cached) {
      result[item.id] = cached;
    } else {
      missing.push(item);
    }
  }

  // Batch concurrent lookups neatly in chunks of 15
  for (let i = 0; i < missing.length; i += 15) {
    const chunk = missing.slice(i, i + 15);
    const resolved = await Promise.all(
      chunk.map(async (item) => {
        const contact = await fetchListingPrivateContact(targetType, item.id, {
          legacyFallback: item.legacyContact || undefined,
        });
        return { id: item.id, contact };
      })
    );
    for (const row of resolved) {
      if (row.contact) {
        result[row.id] = row.contact;
      }
    }
  }

  return result;
}

const ALLOWED_EVENT_PARKING_VALUES: readonly EventParkingAvailability[] = [
  'two_wheeler',
  'two_and_four_wheeler',
  'not_available',
];

function normalizeEventParkingAvailability(raw: unknown): EventParkingAvailability | undefined {
  if (typeof raw === 'string' && (ALLOWED_EVENT_PARKING_VALUES as readonly string[]).includes(raw)) {
    return raw as EventParkingAvailability;
  }
  return undefined;
}

// Create or Update Event
export async function saveCommunityEvent(
  eventInput: Omit<
    CommunityEvent,
    'yesCount' | 'noCount' | 'maybeCount' | 'totalResponses' | 'moderationStatus' | 'createdAt' | 'updatedAt'
  >,
  isNew: boolean
): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error('Please sign in with your verified account before creating or editing an event.');
  }

  const incomingId = typeof eventInput.id === 'string' ? eventInput.id.trim() : '';
  if (isNew && incomingId) {
    throw new Error(
      `Cannot create a new event when an existing event ID ("${incomingId}") is present.`
    );
  }
  if (
    !isNew &&
    (!incomingId ||
      incomingId.length > BLUEPRINT_LIMITS.idMax ||
      !BLUEPRINT_LIMITS.idPattern.test(incomingId))
  ) {
    throw new Error('Cannot update event: missing or invalid original Firestore document ID.');
  }

  const id = isNew ? sanitizeDocId('ev') : incomingId;
  const ref = doc(db, 'events', id);

  let existingEventDoc: CommunityEvent | null = null;
  const isAdminUser = await checkIsAdmin(currentUser.uid, currentUser.email);
  const currentUserProfile = await getCachedUserProfile(currentUser.uid);
  const BLOCKED_USER_ERROR = 'Your account is blocked by Admin. You cannot post or submit listings.';
  if (!isAdminUser && currentUserProfile?.isActive === false) {
    throw new Error(BLOCKED_USER_ERROR);
  }
  if (!isNew) {
    let existingSnap;
    try {
      existingSnap = await getDoc(ref);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `events/${id}`);
    }
    if (!existingSnap.exists()) {
      throw new Error(
        `The event you are trying to update could not be found (ID: ${id}). It may have been deleted; no replacement event was created.`
      );
    }
    existingEventDoc = existingSnap.data() as CommunityEvent;
    const isCreator =
      existingEventDoc.userId === currentUser.uid ||
      existingEventDoc.createdBy === currentUser.uid ||
      existingEventDoc.organizerId === currentUser.uid;
    if (!isCreator && !isAdminUser) {
      throw new Error('Only the original event creator or an Admin can edit this event.');
    }
  }
  const fallbackCoords = getCityCoordinates(eventInput.city);
  const resolvedLat =
    typeof eventInput.latitude === 'number' &&
    Number.isFinite(eventInput.latitude) &&
    eventInput.latitude >= -90 &&
    eventInput.latitude <= 90
      ? Number(eventInput.latitude.toFixed(6))
      : fallbackCoords?.lat;
  const resolvedLng =
    typeof eventInput.longitude === 'number' &&
    Number.isFinite(eventInput.longitude) &&
    eventInput.longitude >= -180 &&
    eventInput.longitude <= 180
      ? Number(eventInput.longitude.toFixed(6))
      : fallbackCoords?.lng;

  const cleanMadhkhwan = (eventInput.madhkhwanNames || [])
    .map((n) => clampStr(n, BLUEPRINT_LIMITS.reciterNameMax))
    .filter(Boolean)
    .slice(0, BLUEPRINT_LIMITS.reciterListMax);
  const cleanNauhakhwan = (eventInput.nauhakhwanNames || [])
    .map((n) => clampStr(n, BLUEPRINT_LIMITS.reciterNameMax))
    .filter(Boolean)
    .slice(0, BLUEPRINT_LIMITS.reciterListMax);
  const cleanAnjumanGroups = (eventInput.anjumanGroups || [])
    .map((group) => ({
      anjumanName: clampStr(group.anjumanName, BLUEPRINT_LIMITS.anjumanNameMax),
      nauhakhwanNames: (group.nauhakhwanNames || [])
        .map((n) => clampStr(n, BLUEPRINT_LIMITS.reciterNameMax))
        .filter(Boolean)
        .slice(0, BLUEPRINT_LIMITS.reciterListMax),
    }))
    .filter((group) => group.anjumanName.length > 0)
    .slice(0, BLUEPRINT_LIMITS.anjumanGroupMax);

  const isFatehaCategoryId = isFatehaCategoryLike(eventInput.categoryId, eventInput.categoryName);
  const rawMainImage =
    eventInput.imageUrl ||
    (isFatehaCategoryId ? eventInput.deceasedPhoto || eventInput.posterUrl : eventInput.posterUrl || eventInput.deceasedPhoto);
  const cleanImageUrl = sanitizeEventImageUrl(
    rawMainImage,
    BLUEPRINT_LIMITS.eventPosterMax,
    isFatehaCategoryId ? 'Portrait photo' : 'Event image'
  );
  const cleanThumbnailUrl = sanitizeEventImageUrl(
    eventInput.thumbnailUrl,
    BLUEPRINT_LIMITS.thumbnailMax,
    'Thumbnail image'
  );
  const cleanImageType: 'landscape' | 'portrait' =
    eventInput.imageType === 'portrait' || eventInput.imageType === 'landscape'
      ? eventInput.imageType
      : isFatehaCategoryId
      ? 'portrait'
      : 'landscape';

  // Store lightweight legacy mirror only for short external URLs; avoid duplicating >200KB base64 in multiple fields
  const isDataUri = cleanImageUrl.startsWith('data:');
  const cleanDeceasedPhoto = isFatehaCategoryId && cleanImageUrl && !isDataUri ? cleanImageUrl : '';
  const cleanPosterUrl = !isFatehaCategoryId && cleanImageUrl && !isDataUri ? cleanImageUrl : '';

  const cleanDeceasedGender =
    eventInput.deceasedGender === 'male' || eventInput.deceasedGender === 'female'
      ? eventInput.deceasedGender
      : undefined;
  const cleanDeceasedName = clampStr(eventInput.deceasedName, BLUEPRINT_LIMITS.deceasedNameMax);
  const cleanDeceasedFatherName = clampStr(
    eventInput.deceasedFatherName,
    BLUEPRINT_LIMITS.deceasedFatherNameMax
  );
  const cleanFatherName = clampStr(
    eventInput.fatherName || cleanDeceasedFatherName,
    BLUEPRINT_LIMITS.fatherNameMax
  );
  const cleanLinkedInteqalId =
    eventInput.linkedInteqalId && BLUEPRINT_LIMITS.idPattern.test(eventInput.linkedInteqalId.trim())
      ? eventInput.linkedInteqalId.trim().slice(0, BLUEPRINT_LIMITS.idMax)
      : '';
  const cleanLinkedInteqalTitle = clampStr(
    eventInput.linkedInteqalTitle,
    BLUEPRINT_LIMITS.linkedTitleMax
  );
  const cleanEventDate = isValidYyyyMmDd(eventInput.eventDate)
    ? eventInput.eventDate.trim()
    : getTodayYyyyMmDd();
  const cleanExpiredDate = isValidYyyyMmDd(eventInput.expiredDate)
    ? eventInput.expiredDate.trim()
    : '';
  const cleanEndDate =
    eventInput.endDate && isValidYyyyMmDd(eventInput.endDate)
      ? eventInput.endDate.trim()
      : clampStr(eventInput.endDate, 10);

  await validateEventDatesBeforeSave({
    kind: 'event',
    categoryId: eventInput.categoryId,
    categoryName: eventInput.categoryName,
    eventDate: cleanEventDate,
    endDate: isFatehaCategoryId ? undefined : cleanEndDate,
    expiredDate: cleanExpiredDate,
  });
  const cleanStartTime = isFatehaCategoryId
    ? normalizeTimeHHMM(eventInput.startTime)
    : normalizeTimeHHMM(eventInput.startTime, '19:30');
  const cleanEndTime = isFatehaCategoryId
    ? ''
    : normalizeTimeHHMM(eventInput.endTime);

  const cleanTitle = clampStr(eventInput.title, BLUEPRINT_LIMITS.titleMax);
  const cleanCategoryName = clampStr(eventInput.categoryName, BLUEPRINT_LIMITS.subcategoryMax) || 'Majlis';
  const cleanHijriDate = clampStr(
    eventInput.hijriDate ||
      formatIndianHijriDateLabel(
        cleanExpiredDate || cleanEventDate,
        loadCachedHijriMonthStarts().records,
        'en'
      ),
    80
  );
  const cleanDescription = clampStr(eventInput.description, BLUEPRINT_LIMITS.descriptionMax);
  const cleanOrganizerName = clampStr(eventInput.organizerName, BLUEPRINT_LIMITS.organizerMax);
  const cleanContactNumber = clampStr(eventInput.contactNumber, BLUEPRINT_LIMITS.contactMax);
  const cleanCity = clampStr(eventInput.city, BLUEPRINT_LIMITS.cityMax);
  const cleanVenueName = clampStr(eventInput.venueName, BLUEPRINT_LIMITS.venueMax);

  if (cleanTitle.length < 3) {
    throw new Error('Event title must be at least 3 characters.');
  }
  if (cleanDescription.length < 10) {
    throw new Error('Event description must be at least 10 characters.');
  }
  if (cleanContactNumber.length < 6) {
    throw new Error('Please enter a valid contact number (at least 6 characters).');
  }
  if (!isFatehaCategoryId && cleanCity.length < 2) {
    throw new Error('Please enter or select a valid city for the event location.');
  }

  const cleanSubcategory = clampStr(eventInput.subcategory, BLUEPRINT_LIMITS.subcategoryMax);
  const cleanSubcategoryCustomName =
    cleanSubcategory === 'Other'
      ? clampStr(eventInput.subcategoryCustomName, BLUEPRINT_LIMITS.subcategoryCustomNameMax)
      : '';

  const computedEndDateTimeMs = computeEventEndDateTimeMs({
    categoryId: eventInput.categoryId,
    categoryName: cleanCategoryName,
    eventDate: cleanEventDate,
    endDate: cleanEndDate,
    fatehaDays: eventInput.fatehaDays,
    startTime: cleanStartTime,
    endTime: cleanEndTime,
    status: eventInput.status,
  });
  const computedExpireAtMs = computeEventExpireAtMs({
    categoryId: eventInput.categoryId,
    categoryName: cleanCategoryName,
    eventDate: cleanEventDate,
    endDate: cleanEndDate,
    fatehaDays: eventInput.fatehaDays,
    startTime: cleanStartTime,
    endTime: cleanEndTime,
    status: eventInput.status,
  });

  const cleanContactVisibility: ContactVisibility = normalizeContactVisibility(eventInput);

  const cleanParkingAvailability = normalizeEventParkingAvailability(
    eventInput.parkingAvailability
  );

  const commonMutableFields = {
    title: cleanTitle,
    ...(cleanFatherName ? { fatherName: cleanFatherName } : {}),
    ...(cleanDeceasedPhoto ? { deceasedPhoto: cleanDeceasedPhoto } : {}),
    ...(cleanDeceasedGender ? { deceasedGender: cleanDeceasedGender } : {}),
    ...(cleanDeceasedName ? { deceasedName: cleanDeceasedName } : {}),
    ...(cleanDeceasedFatherName ? { deceasedFatherName: cleanDeceasedFatherName } : {}),
    categoryId: eventInput.categoryId,
    categoryName: cleanCategoryName,
    category: cleanCategoryName,
    ...(cleanSubcategory ? { subcategory: cleanSubcategory } : {}),
    ...(cleanSubcategoryCustomName ? { subcategoryCustomName: cleanSubcategoryCustomName } : {}),
    description: cleanDescription,
    ...(cleanPosterUrl ? { posterUrl: cleanPosterUrl } : {}),
    ...(cleanImageUrl ? { imageUrl: cleanImageUrl, imageType: cleanImageType } : {}),
    ...(cleanThumbnailUrl ? { thumbnailUrl: cleanThumbnailUrl } : {}),
    ...(cleanLinkedInteqalId ? { linkedInteqalId: cleanLinkedInteqalId } : {}),
    ...(cleanLinkedInteqalTitle ? { linkedInteqalTitle: cleanLinkedInteqalTitle } : {}),
    contactVisibility: cleanContactVisibility,
    ...(isAdminUser && typeof eventInput.isUrgent === 'boolean'
      ? { isUrgent: eventInput.isUrgent }
      : {}),
    audienceType: normalizeEventAudienceType(eventInput.audienceType),
    eventDate: cleanEventDate,
    ...(cleanHijriDate ? { hijriDate: cleanHijriDate } : {}),
    ...(cleanExpiredDate ? { expiredDate: cleanExpiredDate } : {}),
    ...(cleanEndDate ? { endDate: cleanEndDate } : {}),
    ...(typeof eventInput.fatehaDays === 'number' &&
    Number.isFinite(eventInput.fatehaDays) &&
    eventInput.fatehaDays >= 1
      ? {
          fatehaDays: Math.min(
            BLUEPRINT_LIMITS.fatehaDaysMax,
            Math.max(1, Math.round(eventInput.fatehaDays))
          ),
        }
      : {}),
    ...(cleanStartTime ? { startTime: cleanStartTime } : {}),
    ...(cleanEndTime ? { endTime: cleanEndTime } : {}),
    ...(computedEndDateTimeMs !== null && Number.isFinite(computedEndDateTimeMs)
      ? { endDateTime: Timestamp.fromMillis(computedEndDateTimeMs) }
      : {}),
    ...(computedExpireAtMs !== null && Number.isFinite(computedExpireAtMs)
      ? { expireAt: Timestamp.fromMillis(computedExpireAtMs) }
      : {}),
    ...(eventInput.repeatWeekly ? { repeatWeekly: true } : {}),
    ...(eventInput.repeatParentId && isNew ? { repeatParentId: eventInput.repeatParentId } : {}),
    ...(eventInput.preacherName
      ? { preacherName: clampStr(eventInput.preacherName, BLUEPRINT_LIMITS.preacherMax) }
      : {}),
    ...(cleanMadhkhwan.length > 0 ? { madhkhwanNames: cleanMadhkhwan } : {}),
    ...(cleanNauhakhwan.length > 0 ? { nauhakhwanNames: cleanNauhakhwan } : {}),
    ...(cleanAnjumanGroups.length > 0 ? { anjumanGroups: cleanAnjumanGroups } : {}),
    ...(cleanOrganizerName ? { organizerName: cleanOrganizerName } : {}),
    ...(cleanCity ? { city: cleanCity } : {}),
    ...(cleanVenueName ? { venueName: cleanVenueName } : {}),
    ...(eventInput.address
      ? { address: clampStr(eventInput.address, BLUEPRINT_LIMITS.addressMax) }
      : {}),
    ...(eventInput.mapQuery
      ? { mapQuery: clampStr(eventInput.mapQuery, BLUEPRINT_LIMITS.addressMax) }
      : {}),
    ...(resolvedLat !== undefined ? { latitude: resolvedLat } : {}),
    ...(resolvedLng !== undefined ? { longitude: resolvedLng } : {}),
    foodAvailable: Boolean(eventInput.foodAvailable),
    ...(eventInput.foodAvailable && eventInput.foodDetails
      ? { foodDetails: clampStr(eventInput.foodDetails, BLUEPRINT_LIMITS.foodDetailsMax) }
      : {}),
    ...(!isFatehaCategoryId && cleanParkingAvailability
      ? { parkingAvailability: cleanParkingAvailability }
      : {}),
    ...(eventInput.additionalInfo
      ? { additionalInfo: clampStr(eventInput.additionalInfo, BLUEPRINT_LIMITS.additionalInfoMax) }
      : {}),
  };

  const isAlreadyPaidExisting = existingEventDoc?.paymentStatus === 'paid';
  const isPreservedExemptExisting =
    existingEventDoc?.paymentStatus === 'exempt' && !isAdminUser;
  const shouldPreserveExistingPayment = isAlreadyPaidExisting || isPreservedExemptExisting;
  const cleanPaymentReference = clampStr(eventInput.paymentReference, 64);
  const hasNewPublishPayment =
    eventInput.paymentStatus === 'paid' &&
    typeof eventInput.paymentAmountInr === 'number' &&
    eventInput.paymentAmountInr >= 1 &&
    Boolean(eventInput.paymentMethod) &&
    cleanPaymentReference.length >= 6;

  const paymentBreakdownFields = {
    ...(typeof eventInput.paymentAmountInr === 'number' &&
    Number.isFinite(eventInput.paymentAmountInr) &&
    eventInput.paymentAmountInr >= 0
      ? { paymentAmountInr: Math.min(100000, Math.max(0, Math.round(eventInput.paymentAmountInr))) }
      : {}),
    ...(typeof eventInput.paymentSubtotalInr === 'number' &&
    Number.isFinite(eventInput.paymentSubtotalInr) &&
    eventInput.paymentSubtotalInr >= 0
      ? { paymentSubtotalInr: Math.min(100000, Math.max(0, Math.round(eventInput.paymentSubtotalInr))) }
      : {}),
    ...(typeof eventInput.paymentTaxInr === 'number' &&
    Number.isFinite(eventInput.paymentTaxInr) &&
    eventInput.paymentTaxInr >= 0
      ? { paymentTaxInr: Math.min(50000, Math.max(0, Math.round(eventInput.paymentTaxInr))) }
      : {}),
    ...(typeof eventInput.paymentTaxRatePercent === 'number' &&
    Number.isFinite(eventInput.paymentTaxRatePercent) &&
    eventInput.paymentTaxRatePercent >= 0
      ? { paymentTaxRatePercent: Math.min(30, Math.max(0, Number(eventInput.paymentTaxRatePercent))) }
      : {}),
  };

  const buildUnsettledPaymentPayload = () => {
    if (
      eventInput.paymentStatus === 'pending' ||
      eventInput.paymentStatus === 'failed' ||
      eventInput.paymentStatus === 'unpaid'
    ) {
      return {
        ...paymentBreakdownFields,
        ...(eventInput.paymentMethod ? { paymentMethod: eventInput.paymentMethod } : {}),
        ...(eventInput.paymentFailureReason
          ? { paymentFailureReason: clampStr(eventInput.paymentFailureReason, 300) }
          : {}),
        paymentStatus: eventInput.paymentStatus,
      };
    }
    if (eventInput.paymentStatus === 'exempt') {
      return {
        ...paymentBreakdownFields,
        paymentStatus: 'exempt' as const,
        paymentGateway: 'manual_exempt' as const,
      };
    }
    return {};
  };

  const newPaymentPayload = hasNewPublishPayment
    ? {
        ...paymentBreakdownFields,
        paymentAmountInr: Math.min(100000, Math.max(1, Math.round(eventInput.paymentAmountInr!))),
        paymentMethod: eventInput.paymentMethod!,
        paymentReference: cleanPaymentReference,
        ...(eventInput.paymentGateway ? { paymentGateway: eventInput.paymentGateway } : {}),
        paymentStatus: 'paid' as const,
      }
    : buildUnsettledPaymentPayload();

  const hasVerifiedOrganizerFlag = Boolean(
    currentUserProfile?.isVerifiedOrganizer === true && currentUserProfile?.isActive !== false
  );
  const desiredVisibility: EventVisibility =
    eventInput.visibility === 'private' ? 'private' : 'public';
  const prevVisibility: EventVisibility =
    existingEventDoc?.visibility === 'private' ? 'private' : 'public';
  const adminAutoApprovePublic =
    isAdminUser &&
    desiredVisibility === 'public' &&
    eventInput.status === 'published';

  const DAILY_LIMIT_ERROR = getTranslations('en').eventForm.dailyLimitReached;
  const MAX_DAILY_SUBMISSIONS =
    typeof currentUserProfile?.dailySubmissionLimit === 'number' &&
    Number.isInteger(currentUserProfile.dailySubmissionLimit) &&
    currentUserProfile.dailySubmissionLimit >= 1 &&
    currentUserProfile.dailySubmissionLimit <= 100
      ? currentUserProfile.dailySubmissionLimit
      : 3;
  const needsQuotaSlot =
    !isAdminUser &&
    eventInput.status === 'published' &&
    (isNew || (existingEventDoc?.status === 'draft' && !existingEventDoc?.submissionQuotaCounted));

  try {
    if (isNew) {
      const isNewPrivatePublished =
        desiredVisibility === 'private' && eventInput.status === 'published';
      const newPrivateToken =
        desiredVisibility === 'private'
          ? eventInput.privateToken && eventInput.privateToken.length >= 16
            ? eventInput.privateToken
            : generatePrivateInviteToken()
          : undefined;
      const newModerationStatus: ModerationStatus = isNewPrivatePublished
        ? 'private_live'
        : adminAutoApprovePublic
        ? 'approved'
        : 'pending';

      const baseNewEventDoc = {
        id,
        userId: currentUser.uid,
        createdBy: currentUser.uid,
        organizerId: currentUser.uid,
        ...commonMutableFields,
        ...newPaymentPayload,
        status: eventInput.status,
        moderationStatus: newModerationStatus,
        visibility: desiredVisibility,
        ...(newPrivateToken ? { privateToken: newPrivateToken } : {}),
        ...(desiredVisibility === 'private'
          ? { inviteLinkActive: isNewPrivatePublished }
          : {}),
        ...(hasVerifiedOrganizerFlag ? { isVerifiedOrganizer: true } : {}),
        yesCount: 0,
        noCount: 0,
        maybeCount: 0,
        totalResponses: 0,
        ...(needsQuotaSlot ? { submissionQuotaCounted: true } : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const contactRef = getPrivateContactDocRef('event', id);
      const privateContactPayload = {
        contactNumber: cleanContactNumber,
        ownerUid: currentUser.uid,
        updatedAt: serverTimestamp(),
      };

      if (needsQuotaSlot) {
        const todayKey = getTodayYyyyMmDd();
        const dailyRef = doc(db, 'users', currentUser.uid, 'dailySubmissions', todayKey);
        await runTransaction(db, async (tx) => {
          const dailySnap = await tx.get(dailyRef);
          const prevCount = dailySnap.exists()
            ? Math.max(0, Number((dailySnap.data() as { count?: number }).count || 0))
            : 0;
          if (prevCount >= MAX_DAILY_SUBMISSIONS) {
            throw new Error(DAILY_LIMIT_ERROR);
          }
          tx.set(dailyRef, {
            dateKey: todayKey,
            count: prevCount + 1,
            updatedAt: serverTimestamp(),
          });
          tx.set(ref, baseNewEventDoc);
          tx.set(contactRef, privateContactPayload);
        });
      } else {
        const batch = writeBatch(db);
        batch.set(ref, baseNewEventDoc);
        batch.set(contactRef, privateContactPayload);
        await batch.commit();
      }
      primePrivateContactCache('event', id, cleanContactNumber);

      if (isNewPrivatePublished && newPrivateToken) {
        await upsertPrivateInviteDoc(newPrivateToken, id, currentUser.uid, true);
      }
    } else {
      const isExistingLiveOrApproved = Boolean(
        existingEventDoc &&
          (existingEventDoc.moderationStatus === 'approved' ||
            existingEventDoc.moderationStatus === 'private_live' ||
            existingEventDoc.moderationStatus === 'live')
      );
      const shouldUpdateStatus = Boolean(
        existingEventDoc &&
          eventInput.status !== existingEventDoc.status &&
          (isAdminUser ||
            (!isExistingLiveOrApproved &&
              (eventInput.status === 'draft' ||
                (eventInput.status === 'published' &&
                  (existingEventDoc.status === 'draft' ||
                    existingEventDoc.paymentStatus === 'paid' ||
                    existingEventDoc.paymentStatus === 'exempt')))))
      );

      const legacyRepairFields: Record<string, unknown> = {};
      if (existingEventDoc) {
        if (existingEventDoc.id !== id && (!existingEventDoc.id || isAdminUser)) {
          legacyRepairFields.id = id;
        }
        if (!existingEventDoc.organizerId && isAdminUser) {
          legacyRepairFields.organizerId = currentUser.uid;
        }
        if (!(existingEventDoc.createdAt instanceof Timestamp)) {
          legacyRepairFields.createdAt = serverTimestamp();
        }
        if (
          isAdminUser &&
          (!Number.isInteger(existingEventDoc.yesCount) ||
            existingEventDoc.yesCount < 0 ||
            !Number.isInteger(existingEventDoc.noCount) ||
            existingEventDoc.noCount < 0 ||
            !Number.isInteger(existingEventDoc.maybeCount) ||
            existingEventDoc.maybeCount < 0 ||
            !Number.isInteger(existingEventDoc.totalResponses) ||
            existingEventDoc.totalResponses < 0)
        ) {
          const safeYes =
            typeof existingEventDoc.yesCount === 'number' && existingEventDoc.yesCount >= 0
              ? Math.round(existingEventDoc.yesCount)
              : 0;
          const safeNo =
            typeof existingEventDoc.noCount === 'number' && existingEventDoc.noCount >= 0
              ? Math.round(existingEventDoc.noCount)
              : 0;
          const safeMaybe =
            typeof existingEventDoc.maybeCount === 'number' && existingEventDoc.maybeCount >= 0
              ? Math.round(existingEventDoc.maybeCount)
              : 0;
          legacyRepairFields.yesCount = safeYes;
          legacyRepairFields.noCount = safeNo;
          legacyRepairFields.maybeCount = safeMaybe;
          legacyRepairFields.totalResponses = safeYes + safeNo + safeMaybe;
        }
        if (
          !isAlreadyPaidExisting &&
          typeof existingEventDoc.paymentReference === 'string' &&
          existingEventDoc.paymentReference.length < 6
        ) {
          legacyRepairFields.paymentReference = deleteField();
        }
        if (
          Object.prototype.hasOwnProperty.call(existingEventDoc, 'paymentGateway') &&
          existingEventDoc.paymentGateway !== 'manual_exempt'
        ) {
          legacyRepairFields.paymentGateway = deleteField();
        }
        if (
          Object.prototype.hasOwnProperty.call(existingEventDoc, 'paymentMethod') &&
          existingEventDoc.paymentMethod !== 'upi' &&
          existingEventDoc.paymentMethod !== 'card' &&
          existingEventDoc.paymentMethod !== 'netbanking'
        ) {
          legacyRepairFields.paymentMethod = deleteField();
        }
      }

      const deleteIfPresent = (field: keyof CommunityEvent): Record<string, unknown> =>
        existingEventDoc && Object.prototype.hasOwnProperty.call(existingEventDoc, field)
          ? { [field]: deleteField() }
          : {};

      const adminAutoApproveDraftPublish = Boolean(
        isAdminUser &&
          desiredVisibility === 'public' &&
          prevVisibility === 'public' &&
          existingEventDoc?.status === 'draft' &&
          eventInput.status === 'published'
      );

      let visibilityUpdateFields: Record<string, unknown> = {};
      let inviteSyncPlan:
        | { mode: 'upsert'; token: string; active: boolean }
        | { mode: 'deactivate'; token: string }
        | null = null;

      if (prevVisibility === 'public' && desiredVisibility === 'private') {
        if (!isAdminUser && existingEventDoc?.moderationStatus === 'rejected') {
          throw new Error(getTranslations('en').commonMisc.rejectedCannotPrivateError);
        }
        const token =
          existingEventDoc?.privateToken && existingEventDoc.privateToken.length >= 16
            ? existingEventDoc.privateToken
            : generatePrivateInviteToken();
        const isPublishedResult =
          (shouldUpdateStatus ? eventInput.status : existingEventDoc?.status) === 'published';
        visibilityUpdateFields = {
          visibility: 'private',
          privateToken: token,
          inviteLinkActive: isPublishedResult,
          moderationStatus: isPublishedResult ? 'private_live' : 'pending',
        };
        if (isPublishedResult) {
          inviteSyncPlan = { mode: 'upsert', token, active: true };
        }
      } else if (prevVisibility === 'private' && desiredVisibility === 'public') {
        visibilityUpdateFields = {
          visibility: 'public',
          inviteLinkActive: false,
          moderationStatus: 'pending',
        };
        if (existingEventDoc?.privateToken && existingEventDoc.privateToken.length >= 16) {
          inviteSyncPlan = { mode: 'deactivate', token: existingEventDoc.privateToken };
        }
      } else if (prevVisibility === 'private' && desiredVisibility === 'private') {
        const token =
          existingEventDoc?.privateToken && existingEventDoc.privateToken.length >= 16
            ? existingEventDoc.privateToken
            : generatePrivateInviteToken();
        const draftToPub =
          existingEventDoc?.status === 'draft' && eventInput.status === 'published';
        const nextActive = draftToPub
          ? true
          : typeof eventInput.inviteLinkActive === 'boolean'
          ? eventInput.inviteLinkActive
          : existingEventDoc?.inviteLinkActive ?? true;
        visibilityUpdateFields = {
          visibility: 'private',
          privateToken: token,
          inviteLinkActive: nextActive,
          ...(draftToPub ? { moderationStatus: 'private_live' } : {}),
        };
        if (draftToPub || !existingEventDoc?.privateToken) {
          inviteSyncPlan = { mode: 'upsert', token, active: nextActive };
        }
      } else {
        visibilityUpdateFields = {
          visibility: 'public',
          ...(adminAutoApproveDraftPublish ? { moderationStatus: 'approved' as const } : {}),
        };
      }

      const baseUpdatePayload = {
        ...legacyRepairFields,
        ...commonMutableFields,
        ...(shouldUpdateStatus ? { status: eventInput.status } : {}),
        ...visibilityUpdateFields,
        ...(!shouldPreserveExistingPayment ? newPaymentPayload : {}),
        ...(hasNewPublishPayment ? deleteIfPresent('paymentFailureReason') : {}),
        ...(cleanFatherName ? {} : deleteIfPresent('fatherName')),
        ...(cleanDeceasedPhoto ? {} : deleteIfPresent('deceasedPhoto')),
        ...(cleanDeceasedGender ? {} : deleteIfPresent('deceasedGender')),
        ...(cleanDeceasedName ? {} : deleteIfPresent('deceasedName')),
        ...(cleanDeceasedFatherName ? {} : deleteIfPresent('deceasedFatherName')),
        ...(cleanSubcategory ? {} : deleteIfPresent('subcategory')),
        ...(cleanSubcategoryCustomName ? {} : deleteIfPresent('subcategoryCustomName')),
        ...(cleanPosterUrl ? {} : deleteIfPresent('posterUrl')),
        ...(cleanImageUrl ? {} : deleteIfPresent('imageUrl')),
        ...(cleanImageUrl ? {} : deleteIfPresent('imageType')),
        ...(cleanThumbnailUrl ? {} : deleteIfPresent('thumbnailUrl')),
        ...(cleanLinkedInteqalId ? {} : deleteIfPresent('linkedInteqalId')),
        ...(cleanLinkedInteqalTitle ? {} : deleteIfPresent('linkedInteqalTitle')),
        ...(cleanHijriDate ? {} : deleteIfPresent('hijriDate')),
        ...(cleanExpiredDate ? {} : deleteIfPresent('expiredDate')),
        ...(cleanEndDate ? {} : deleteIfPresent('endDate')),
        ...(typeof eventInput.fatehaDays === 'number' &&
        Number.isFinite(eventInput.fatehaDays) &&
        eventInput.fatehaDays >= 1
          ? {}
          : deleteIfPresent('fatehaDays')),
        ...(cleanStartTime ? {} : deleteIfPresent('startTime')),
        ...(cleanEndTime ? {} : deleteIfPresent('endTime')),
        ...(eventInput.preacherName ? {} : deleteIfPresent('preacherName')),
        ...(cleanMadhkhwan.length > 0 ? {} : deleteIfPresent('madhkhwanNames')),
        ...(cleanNauhakhwan.length > 0 ? {} : deleteIfPresent('nauhakhwanNames')),
        ...(cleanAnjumanGroups.length > 0 ? {} : deleteIfPresent('anjumanGroups')),
        ...(cleanOrganizerName ? {} : deleteIfPresent('organizerName')),
        ...deleteIfPresent('contactNumber'),
        ...deleteIfPresent('showContactPublicly'),
        ...(cleanCity ? {} : deleteIfPresent('city')),
        ...(cleanVenueName ? {} : deleteIfPresent('venueName')),
        ...(eventInput.address ? {} : deleteIfPresent('address')),
        ...(eventInput.mapQuery ? {} : deleteIfPresent('mapQuery')),
        ...(resolvedLat !== undefined ? {} : deleteIfPresent('latitude')),
        ...(resolvedLng !== undefined ? {} : deleteIfPresent('longitude')),
        ...(eventInput.foodAvailable && eventInput.foodDetails ? {} : deleteIfPresent('foodDetails')),
        ...(!isFatehaCategoryId && cleanParkingAvailability ? {} : deleteIfPresent('parkingAvailability')),
        ...(eventInput.additionalInfo ? {} : deleteIfPresent('additionalInfo')),
        ...(eventInput.repeatWeekly
          ? computedEndDateTimeMs !== null && computedEndDateTimeMs > Date.now()
            ? { repeatNextCreated: false }
            : {}
          : {
              ...deleteIfPresent('repeatWeekly'),
              ...deleteIfPresent('repeatNextCreated'),
            }),
        updatedAt: serverTimestamp(),
      };

      const contactRef = getPrivateContactDocRef('event', id);
      const privateContactPayload = {
        contactNumber: cleanContactNumber,
        ownerUid: existingEventDoc?.organizerId || currentUser.uid,
        updatedAt: serverTimestamp(),
      };

      if (needsQuotaSlot) {
        const todayKey = getTodayYyyyMmDd();
        const dailyRef = doc(db, 'users', currentUser.uid, 'dailySubmissions', todayKey);
        await runTransaction(db, async (tx) => {
          const [dailySnap, latestEventSnap] = await Promise.all([
            tx.get(dailyRef),
            tx.get(ref),
          ]);
          if (!latestEventSnap.exists()) {
            throw new Error(
              `The event you are trying to update could not be found (ID: ${id}).`
            );
          }
          const latestEvent = latestEventSnap.data() as CommunityEvent;
          const stillNeedsSlot =
            latestEvent.status === 'draft' && !latestEvent.submissionQuotaCounted;
          let eventUpdatePayload: Record<string, unknown> = baseUpdatePayload;
          if (stillNeedsSlot) {
            const prevCount = dailySnap.exists()
              ? Math.max(0, Number((dailySnap.data() as { count?: number }).count || 0))
              : 0;
            if (prevCount >= MAX_DAILY_SUBMISSIONS) {
              throw new Error(DAILY_LIMIT_ERROR);
            }
            tx.set(dailyRef, {
              dateKey: todayKey,
              count: prevCount + 1,
              updatedAt: serverTimestamp(),
            });
            eventUpdatePayload = {
              ...baseUpdatePayload,
              submissionQuotaCounted: true,
            };
          }
          tx.update(ref, eventUpdatePayload);
          tx.set(contactRef, privateContactPayload);
        });
      } else {
        const batch = writeBatch(db);
        batch.update(ref, baseUpdatePayload);
        batch.set(contactRef, privateContactPayload);
        await batch.commit();
      }
      primePrivateContactCache('event', id, cleanContactNumber);

      if (inviteSyncPlan) {
        try {
          if (inviteSyncPlan.mode === 'upsert') {
            await upsertPrivateInviteDoc(
              inviteSyncPlan.token,
              id,
              existingEventDoc?.organizerId || currentUser.uid,
              inviteSyncPlan.active
            );
          } else {
            await updateDoc(doc(db, 'privateInvites', inviteSyncPlan.token), {
              isActive: false,
              updatedAt: serverTimestamp(),
            });
          }
        } catch {
          // Non-blocking sync fallback if old invite doc did not exist
        }
      }

      if (
        desiredVisibility !== 'private' &&
        existingEventDoc?.status === 'draft' &&
        eventInput.status === 'cancelled'
      ) {
        try {
          const notifCity = cleanCity || 'Mumbai';
          const cancelPlace = cleanVenueName || cleanCity || 'the scheduled venue';
          await publishCityNotification({
            targetUid: 'all',
            city: notifCity,
            title: `Event Cancelled: ${commonMutableFields.title}`,
            message: `The gathering scheduled for ${commonMutableFields.eventDate} at ${cancelPlace} has been cancelled.`,
            type: 'cancellation',
            eventId: id,
          });
        } catch {
          // Non-blocking notification failure should not fail saved event
        }
      }
    }
    return id;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message === DAILY_LIMIT_ERROR || err.message === BLOCKED_USER_ERROR)
    ) {
      throw err;
    }
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `events/${id}`);
  }
}

export async function publishCityNotification(input: {
  targetUid: string;
  city: string;
  title: string;
  message: string;
  type: CommunityNotification['type'];
  eventId?: string;
}): Promise<void> {
  const id = sanitizeDocId('notif');
  try {
    await setDoc(doc(db, 'notifications', id), {
      id,
      targetUid: input.targetUid,
      city: clampStr(input.city, 80) || 'Mumbai',
      title: clampStr(input.title, 140),
      message: clampStr(input.message, 400),
      type: input.type,
      ...(input.eventId ? { eventId: input.eventId } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `notifications/${id}`);
  }
}

export async function markNotificationRead(uid: string, notificationId: string): Promise<void> {
  const path = `users/${uid}/readNotifications/${notificationId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'readNotifications', notificationId), {
      notificationId,
      readAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

// Submit Business Advertisement Request (contact phone saved strictly to private subcollection)
export async function submitBusinessAdRequest(
  input: Omit<PromotionalBanner, 'id' | 'status' | 'clicks' | 'createdAt' | 'updatedAt'> & {
    contactPhone?: string;
  },
  isAdminImmediate = false
): Promise<string> {
  const id = sanitizeDocId('ad');
  const brandName = clampStr((input.businessName || input.title || '').trim(), PROMOTION_BRAND_MAX_LEN);
  if (!brandName) {
    throw new Error('Brand name is required (max 40 characters).');
  }
  const cleanTagline = clampStr(
    (input.tagline || '').replace(/\s+/g, ' ').trim(),
    PROMOTION_TAGLINE_MAX_LEN
  );
  const safeLinkUrl = input.linkUrl ? sanitizeHttpsPromotionUrl(input.linkUrl) : null;
  if (input.linkUrl && !safeLinkUrl) {
    throw new Error('Please enter a valid https:// link (website, Instagram, Facebook, or WhatsApp).');
  }
  const cleanPhone = input.contactPhone ? normalizePhone10Digits(input.contactPhone) : '';
  if (input.contactPhone && !isValidPhone10Digits(cleanPhone)) {
    throw new Error('Please enter a valid 10-digit mobile number.');
  }
  const durationDays = input.durationDays || 7;
  const city = clampStr(input.city || 'Mumbai', 80);
  const computedEndDate = input.endDate || computePromotionEndDate(input.startDate, durationDays);
  const computedPriceInr =
    typeof input.priceInr === 'number' && Number.isFinite(input.priceInr) && input.priceInr >= 0
      ? Math.round(input.priceInr)
      : calculatePromotionPriceInr(durationDays, city);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'banners', id), {
      id,
      title: brandName,
      businessName: brandName,
      ...(cleanTagline ? { tagline: cleanTagline } : {}),
      type: input.type,
      imageUrl: clampStr(input.mobileImageUrl || input.imageUrl, BLUEPRINT_LIMITS.bannerImageMax),
      mobileImageUrl: clampStr(input.mobileImageUrl || input.imageUrl, BLUEPRINT_LIMITS.bannerImageMax),
      ...(safeLinkUrl ? { linkUrl: clampStr(safeLinkUrl, PROMOTION_LINK_MAX_LEN) } : {}),
      city,
      startDate: input.startDate,
      endDate: computedEndDate,
      durationDays,
      priceInr: computedPriceInr,
      paymentStatus: input.paymentStatus || (isAdminImmediate ? 'exempt' : 'pending'),
      ...(input.paymentReference ? { paymentReference: clampStr(input.paymentReference, 80) } : {}),
      ...(input.adminNote ? { adminNote: clampStr(input.adminNote, 500) } : {}),
      placement: input.placement,
      status: isAdminImmediate ? 'active' : 'pending',
      submittedByUid: input.submittedByUid,
      views: 0,
      clicks: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (cleanPhone && isValidPhone10Digits(cleanPhone)) {
      batch.set(getPrivateContactDocRef('banner', id), {
        contactNumber: cleanPhone,
        ownerUid: input.submittedByUid,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    if (cleanPhone) {
      primePrivateContactCache('banner', id, cleanPhone);
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `banners/${id}`);
  }
}

export async function recordBannerClick(banner: PromotionalBanner): Promise<void> {
  try {
    await updateDoc(doc(db, 'banners', banner.id), {
      clicks: (banner.clicks ?? 0) + 1,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking for anonymous/unverified visitors
  }
}

export async function recordBannerView(banner: PromotionalBanner): Promise<void> {
  try {
    if (!auth.currentUser) return;
    await updateDoc(doc(db, 'banners', banner.id), {
      views: (banner.views ?? 0) + 1,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-blocking telemetry
  }
}

// Submit Private Donation Record
export async function submitDonation(
  input: Omit<DonationRecord, 'id' | 'referenceNumber' | 'status' | 'createdAt'>
): Promise<DonationRecord> {
  const id = sanitizeDocId('don');
  const referenceNumber = `SHU-${Date.now().toString(36).toUpperCase()}`;
  const record: DonationRecord = {
    id,
    donorUid: input.donorUid,
    donorName: clampStr(input.donorName, 100),
    amountInr: Math.max(10, Math.round(input.amountInr)),
    purpose: input.purpose,
    paymentMethod: input.paymentMethod,
    referenceNumber,
    status: 'completed',
  };
  try {
    await setDoc(doc(db, 'donations', id), {
      ...record,
      createdAt: serverTimestamp(),
    });
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `donations/${id}`);
  }
}

// Submit Inteqal Announcement (Urgent Admin Approval Queue for members, instant for Admin)
export async function submitInteqalAnnouncement(
  input: Omit<
    InteqalAnnouncement,
    'id' | 'paymentReference' | 'paymentStatus' | 'status' | 'moderationStatus' | 'expiresAt' | 'createdAt' | 'updatedAt'
  > & {
    paymentStatus?: 'paid' | 'exempt';
  }
): Promise<InteqalAnnouncement> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error('Please sign in with your verified account before submitting an Inteqal announcement.');
  }

  const isAdminActor = await checkIsAdmin(currentUser.uid, currentUser.email);
  const currentUserProfile = await getCachedUserProfile(currentUser.uid);
  const BLOCKED_USER_ERROR = 'Your account is blocked by Admin. You cannot post or submit listings.';
  if (!isAdminActor && currentUserProfile?.isActive === false) {
    throw new Error(BLOCKED_USER_ERROR);
  }
  const isVerifiedOrgUser = Boolean(
    currentUserProfile?.isVerifiedOrganizer === true && currentUserProfile?.isActive !== false
  );
  const DAILY_LIMIT_ERROR = getTranslations('en').inteqalForm.dailyLimitReached;
  const MAX_DAILY_SUBMISSIONS =
    typeof currentUserProfile?.dailySubmissionLimit === 'number' &&
    Number.isInteger(currentUserProfile.dailySubmissionLimit) &&
    currentUserProfile.dailySubmissionLimit >= 1 &&
    currentUserProfile.dailySubmissionLimit <= 100
      ? currentUserProfile.dailySubmissionLimit
      : 3;

  const id = sanitizeDocId('inteqal');
  const isExempt = input.paymentStatus === 'exempt' || input.paymentAmountInr <= 0;
  const paymentReference = isExempt
    ? `SHU-INT-FREE-${Date.now().toString(36).toUpperCase()}`
    : `SHU-INT-${Date.now().toString(36).toUpperCase()}`;

  const rawImage = input.imageUrl || input.photoUrl;
  const cleanImageUrl = sanitizeEventImageUrl(
    rawImage,
    BLUEPRINT_LIMITS.inteqalPhotoMax,
    'Deceased portrait photo'
  );
  const cleanThumbnailUrl = sanitizeEventImageUrl(
    input.thumbnailUrl,
    BLUEPRINT_LIMITS.thumbnailMax,
    'Portrait thumbnail'
  );
  const cleanAge = clampStr(input.age, BLUEPRINT_LIMITS.inteqalAgeMax);
  const cleanBirthDate = clampStr(input.birthDate, 10);
  const cleanInteqalDate = isValidYyyyMmDd(input.inteqalDate) ? input.inteqalDate.trim() : '';
  const cleanJanazaPlace = clampStr(input.janazaPlace, BLUEPRINT_LIMITS.inteqalJanazaPlaceMax);
  const cleanCondolence = clampStr(input.condolenceNotice, BLUEPRINT_LIMITS.inteqalNoticeMax);
  const cleanParkingNote = clampStr(input.parkingNote, BLUEPRINT_LIMITS.inteqalParkingNoteMax);
  const cleanBurialTime = clampStr(input.burialTime, BLUEPRINT_LIMITS.inteqalBurialTimeMax);
  const cleanMotherOrFather = clampStr(
    input.motherOrFatherName || input.fatherName,
    BLUEPRINT_LIMITS.inteqalNameMax
  );

  await validateEventDatesBeforeSave({
    kind: 'inteqal',
    burialDate: input.burialDate,
  });

  const expiresAtMs = computeInteqalExpiryMs(input.burialDate, cleanBurialTime);
  if (expiresAtMs === null) {
    throw new Error('Please enter a valid burial date and Namaz-e-Janaza time.');
  }
  const expiresAtTimestamp = Timestamp.fromMillis(expiresAtMs);

  const autoApprove = isAdminActor;
  const nextStatus: InteqalAnnouncement['status'] = autoApprove ? 'published' : 'pending';
  const nextModerationStatus: ModerationStatus = autoApprove ? 'approved' : 'pending';
  const cleanApplicantContact = clampStr(input.applicantContact, BLUEPRINT_LIMITS.contactMax);
  if (cleanApplicantContact.length < 6) {
    throw new Error('Please enter a valid family contact number (at least 6 characters).');
  }
  const cleanContactVisibility: ContactVisibility = normalizeContactVisibility(input);

  const record: InteqalAnnouncement = {
    id,
    deceasedName: clampStr(input.deceasedName, BLUEPRINT_LIMITS.inteqalNameMax),
    fatherName: cleanMotherOrFather,
    ...(cleanMotherOrFather ? { motherOrFatherName: cleanMotherOrFather } : {}),
    ...(cleanImageUrl && !cleanImageUrl.startsWith('data:') ? { photoUrl: cleanImageUrl } : {}),
    ...(cleanImageUrl ? { imageUrl: cleanImageUrl, imageType: 'portrait' as const } : {}),
    ...(cleanThumbnailUrl ? { thumbnailUrl: cleanThumbnailUrl } : {}),
    ...(cleanAge ? { age: cleanAge } : {}),
    ...(cleanBirthDate ? { birthDate: cleanBirthDate } : {}),
    ...(cleanInteqalDate ? { inteqalDate: cleanInteqalDate } : {}),
    gender: input.gender,
    burialDate: input.burialDate,
    burialTime: cleanBurialTime,
    ...(cleanJanazaPlace ? { janazaPlace: cleanJanazaPlace } : {}),
    applicantName: clampStr(input.applicantName, BLUEPRINT_LIMITS.inteqalNameMax),
    applicantRelation: clampStr(input.applicantRelation, BLUEPRINT_LIMITS.inteqalRelationMax),
    contactVisibility: cleanContactVisibility,
    requestNamazEWehshat: Boolean(input.requestNamazEWehshat),
    graveyardName: clampStr(input.graveyardName, BLUEPRINT_LIMITS.inteqalGraveyardMax),
    graveyardLocation: clampStr(input.graveyardLocation, BLUEPRINT_LIMITS.inteqalLocationMax),
    city: clampStr(input.city, BLUEPRINT_LIMITS.cityMax) || 'Mumbai',
    ...(cleanCondolence ? { condolenceNotice: cleanCondolence } : {}),
    ...(input.parkingAvailability ? { parkingAvailability: input.parkingAvailability } : {}),
    ...(cleanParkingNote ? { parkingNote: cleanParkingNote } : {}),
    paymentAmountInr: isExempt ? 0 : Math.max(51, Math.round(input.paymentAmountInr)),
    ...(!isExempt && input.paymentMethod ? { paymentMethod: input.paymentMethod } : {}),
    paymentReference,
    paymentStatus: isExempt ? 'exempt' : 'paid',
    status: nextStatus,
    moderationStatus: nextModerationStatus,
    isUrgent: isAdminActor,
    ...(isVerifiedOrgUser ? { isVerifiedOrganizer: true } : {}),
    expiresAt: expiresAtTimestamp,
    expireAt: expiresAtTimestamp,
    submittedByUid: currentUser.uid,
  };

  const inteqalRef = doc(db, 'inteqalAnnouncements', id);
  const contactRef = getPrivateContactDocRef('inteqal', id);
  const inteqalPayload = {
    ...record,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  const privateContactPayload = {
    contactNumber: cleanApplicantContact,
    ownerUid: currentUser.uid,
    updatedAt: serverTimestamp(),
  };

  try {
    if (!isAdminActor && isVerifiedOrgUser) {
      const todayKey = getTodayYyyyMmDd();
      const dailyRef = doc(db, 'users', currentUser.uid, 'dailySubmissions', todayKey);
      await runTransaction(db, async (tx) => {
        const dailySnap = await tx.get(dailyRef);
        const prevCount = dailySnap.exists()
          ? Math.max(0, Number((dailySnap.data() as { count?: number }).count || 0))
          : 0;
        if (prevCount >= MAX_DAILY_SUBMISSIONS) {
          throw new Error(DAILY_LIMIT_ERROR);
        }
        tx.set(dailyRef, {
          dateKey: todayKey,
          count: prevCount + 1,
          updatedAt: serverTimestamp(),
        });
        tx.set(inteqalRef, inteqalPayload);
        tx.set(contactRef, privateContactPayload);
      });
    } else {
      const batch = writeBatch(db);
      batch.set(inteqalRef, inteqalPayload);
      batch.set(contactRef, privateContactPayload);
      await batch.commit();
    }
    primePrivateContactCache('inteqal', id, cleanApplicantContact);
    return record;
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message === DAILY_LIMIT_ERROR || err.message === BLOCKED_USER_ERROR)
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.CREATE, `inteqalAnnouncements/${id}`);
  }
}

export type InteqalEditableFields = Pick<
  InteqalAnnouncement,
  | 'deceasedName'
  | 'fatherName'
  | 'motherOrFatherName'
  | 'photoUrl'
  | 'imageUrl'
  | 'thumbnailUrl'
  | 'imageType'
  | 'age'
  | 'birthDate'
  | 'inteqalDate'
  | 'gender'
  | 'burialDate'
  | 'burialTime'
  | 'janazaPlace'
  | 'applicantName'
  | 'applicantContact'
  | 'applicantRelation'
  | 'showContactPublicly'
  | 'contactVisibility'
  | 'requestNamazEWehshat'
  | 'graveyardName'
  | 'graveyardLocation'
  | 'city'
  | 'condolenceNotice'
  | 'parkingAvailability'
  | 'parkingNote'
>;

// Update Existing Inteqal Announcement (Original Publisher or Admin — Recalculates 24h IST Expiry)
export async function updateInteqalAnnouncement(
  announcementId: string,
  input: InteqalEditableFields
): Promise<InteqalAnnouncement> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error('Please sign in with your verified account before editing an Inteqal listing.');
  }

  const ref = doc(db, 'inteqalAnnouncements', announcementId);
  const existingSnap = await getDoc(ref);
  if (!existingSnap.exists()) {
    throw new Error('This Inteqal listing could not be found.');
  }
  const existing = existingSnap.data() as InteqalAnnouncement;
  const isOriginalPublisher = existing.submittedByUid === currentUser.uid;
  const isAdminActor = await checkIsAdmin(currentUser.uid, currentUser.email);
  if (!isOriginalPublisher && !isAdminActor) {
    throw new Error('Only the original publisher or an Admin can edit this Inteqal listing.');
  }
  if (existing.status === 'archived' && !isAdminActor) {
    throw new Error('Archived Inteqal listings can only be restored by an administrator.');
  }

  const rawImage = input.imageUrl || input.photoUrl;
  const cleanImageUrl = sanitizeEventImageUrl(
    rawImage,
    BLUEPRINT_LIMITS.inteqalPhotoMax,
    'Deceased portrait photo'
  );
  const cleanThumbnailUrl = sanitizeEventImageUrl(
    input.thumbnailUrl,
    BLUEPRINT_LIMITS.thumbnailMax,
    'Portrait thumbnail'
  );
  const cleanPhotoUrl = cleanImageUrl && !cleanImageUrl.startsWith('data:') ? cleanImageUrl : '';
  const cleanAge = clampStr(input.age, BLUEPRINT_LIMITS.inteqalAgeMax);
  const cleanBirthDate = clampStr(input.birthDate, 10);
  const cleanInteqalDate = isValidYyyyMmDd(input.inteqalDate) ? input.inteqalDate.trim() : '';
  const cleanJanazaPlace = clampStr(input.janazaPlace, BLUEPRINT_LIMITS.inteqalJanazaPlaceMax);
  const cleanCondolence = clampStr(input.condolenceNotice, BLUEPRINT_LIMITS.inteqalNoticeMax);
  const cleanParkingNote = clampStr(input.parkingNote, BLUEPRINT_LIMITS.inteqalParkingNoteMax);
  const cleanBurialTime = clampStr(input.burialTime, BLUEPRINT_LIMITS.inteqalBurialTimeMax);
  const cleanMotherOrFather = clampStr(
    input.motherOrFatherName || input.fatherName,
    BLUEPRINT_LIMITS.inteqalNameMax
  );
  const cleanApplicantContact = clampStr(input.applicantContact, BLUEPRINT_LIMITS.contactMax);
  if (cleanApplicantContact.length < 6) {
    throw new Error('Please enter a valid family contact number (at least 6 characters).');
  }
  const cleanContactVisibility: ContactVisibility = normalizeContactVisibility(input);

  await validateEventDatesBeforeSave({
    kind: 'inteqal',
    burialDate: input.burialDate,
  });

  const expiresAtMs = computeInteqalExpiryMs(input.burialDate, cleanBurialTime);
  if (expiresAtMs === null) {
    throw new Error('Please enter a valid burial date and Namaz-e-Janaza time.');
  }
  const expiresAtTimestamp = Timestamp.fromMillis(expiresAtMs);
  const nextStatus: InteqalAnnouncement['status'] =
    existing.status === 'pending'
      ? 'pending'
      : expiresAtMs > Date.now()
      ? 'published'
      : 'expired';

  const updatedFields = {
    deceasedName: clampStr(input.deceasedName, BLUEPRINT_LIMITS.inteqalNameMax),
    fatherName: cleanMotherOrFather,
    motherOrFatherName: cleanMotherOrFather,
    gender: input.gender,
    burialDate: input.burialDate,
    burialTime: cleanBurialTime,
    applicantName: clampStr(input.applicantName, BLUEPRINT_LIMITS.inteqalNameMax),
    applicantRelation: clampStr(input.applicantRelation, BLUEPRINT_LIMITS.inteqalRelationMax),
    contactVisibility: cleanContactVisibility,
    requestNamazEWehshat: Boolean(input.requestNamazEWehshat),
    graveyardName: clampStr(input.graveyardName, BLUEPRINT_LIMITS.inteqalGraveyardMax),
    graveyardLocation: clampStr(input.graveyardLocation, BLUEPRINT_LIMITS.inteqalLocationMax),
    city: clampStr(input.city, BLUEPRINT_LIMITS.cityMax) || 'Mumbai',
  };

  const legacyRepairFields: Record<string, unknown> = {};
  if (existing.id !== announcementId && (!existing.id || isAdminActor)) {
    legacyRepairFields.id = announcementId;
  }
  if (!existing.submittedByUid && isAdminActor) {
    legacyRepairFields.submittedByUid = currentUser.uid;
  }
  if (!(existing.createdAt instanceof Timestamp)) {
    legacyRepairFields.createdAt = serverTimestamp();
  }

  try {
    const contactRef = getPrivateContactDocRef('inteqal', announcementId);
    const batch = writeBatch(db);
    batch.update(ref, {
      ...legacyRepairFields,
      ...updatedFields,
      ...(Object.prototype.hasOwnProperty.call(existing, 'applicantContact')
        ? { applicantContact: deleteField() }
        : {}),
      ...(Object.prototype.hasOwnProperty.call(existing, 'showContactPublicly')
        ? { showContactPublicly: deleteField() }
        : {}),
      ...(cleanPhotoUrl ? { photoUrl: cleanPhotoUrl } : { photoUrl: deleteField() }),
      ...(cleanImageUrl ? { imageUrl: cleanImageUrl, imageType: 'portrait' } : { imageUrl: deleteField(), imageType: deleteField() }),
      ...(cleanThumbnailUrl ? { thumbnailUrl: cleanThumbnailUrl } : { thumbnailUrl: deleteField() }),
      ...(cleanAge ? { age: cleanAge } : { age: deleteField() }),
      ...(cleanBirthDate ? { birthDate: cleanBirthDate } : { birthDate: deleteField() }),
      ...(cleanInteqalDate ? { inteqalDate: cleanInteqalDate } : { inteqalDate: deleteField() }),
      ...(cleanJanazaPlace ? { janazaPlace: cleanJanazaPlace } : { janazaPlace: deleteField() }),
      ...(cleanCondolence ? { condolenceNotice: cleanCondolence } : { condolenceNotice: deleteField() }),
      ...(input.parkingAvailability
        ? { parkingAvailability: input.parkingAvailability }
        : { parkingAvailability: deleteField() }),
      ...(cleanParkingNote ? { parkingNote: cleanParkingNote } : { parkingNote: deleteField() }),
      expiresAt: expiresAtTimestamp,
      expireAt: expiresAtTimestamp,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
    batch.set(contactRef, {
      contactNumber: cleanApplicantContact,
      ownerUid: existing.submittedByUid || currentUser.uid,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    primePrivateContactCache('inteqal', announcementId, cleanApplicantContact);

    const merged: InteqalAnnouncement = {
      ...existing,
      ...(legacyRepairFields.id ? { id: announcementId } : {}),
      ...(legacyRepairFields.submittedByUid ? { submittedByUid: currentUser.uid } : {}),
      ...updatedFields,
      ...(cleanPhotoUrl ? { photoUrl: cleanPhotoUrl } : {}),
      ...(cleanImageUrl ? { imageUrl: cleanImageUrl, imageType: 'portrait' } : {}),
      ...(cleanThumbnailUrl ? { thumbnailUrl: cleanThumbnailUrl } : {}),
      ...(cleanAge ? { age: cleanAge } : {}),
      ...(cleanBirthDate ? { birthDate: cleanBirthDate } : {}),
      ...(cleanInteqalDate ? { inteqalDate: cleanInteqalDate } : {}),
      ...(cleanJanazaPlace ? { janazaPlace: cleanJanazaPlace } : {}),
      ...(cleanCondolence ? { condolenceNotice: cleanCondolence } : {}),
      ...(input.parkingAvailability ? { parkingAvailability: input.parkingAvailability } : {}),
      ...(cleanParkingNote ? { parkingNote: cleanParkingNote } : {}),
      expiresAt: expiresAtTimestamp,
      expireAt: expiresAtTimestamp,
      status: nextStatus,
    };
    delete merged.applicantContact;
    delete merged.showContactPublicly;
    if (!cleanPhotoUrl) delete merged.photoUrl;
    if (!cleanImageUrl) {
      delete merged.imageUrl;
      delete merged.imageType;
    }
    if (!cleanThumbnailUrl) delete merged.thumbnailUrl;
    if (!cleanAge) delete merged.age;
    if (!cleanBirthDate) delete merged.birthDate;
    if (!cleanInteqalDate) delete merged.inteqalDate;
    if (!cleanJanazaPlace) delete merged.janazaPlace;
    if (!cleanCondolence) delete merged.condolenceNotice;
    if (!input.parkingAvailability) delete merged.parkingAvailability;
    if (!cleanParkingNote) delete merged.parkingNote;
    return merged;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `inteqalAnnouncements/${announcementId}`);
  }
}

export async function adminUpdateInteqalModeration(
  announcementId: string,
  moderationStatus: 'approved' | 'rejected',
  rejectionReason?: string
): Promise<void> {
  try {
    const ref = doc(db, 'inteqalAnnouncements', announcementId);
    const snap = await getDoc(ref);
    const existing = snap.exists() ? (snap.data() as InteqalAnnouncement) : null;
    const cleanReason = clampStr(rejectionReason, BLUEPRINT_LIMITS.rejectionReasonMax);

    let nextStatus: InteqalAnnouncement['status'] =
      moderationStatus === 'rejected' ? 'rejected' : 'published';
    if (moderationStatus === 'approved' && existing) {
      const expMs = getInteqalExpiryMs(existing);
      if (expMs !== null && Date.now() >= expMs) {
        nextStatus = 'expired';
      }
    }

    await updateDoc(ref, {
      moderationStatus,
      status: nextStatus,
      ...(moderationStatus === 'rejected' && cleanReason
        ? { rejectionReason: cleanReason }
        : { rejectionReason: deleteField() }),
      updatedAt: serverTimestamp(),
    });

    await recordModerationHistory({
      targetType: 'inteqal',
      targetId: announcementId,
      targetTitle: existing?.deceasedName || 'Inteqal Announcement',
      categoryLabel: 'Inteqal (Urgent)',
      action: moderationStatus,
      changesSummary:
        moderationStatus === 'approved'
          ? `Approved Urgent Inteqal announcement (${existing?.city || 'India'}).`
          : `Rejected Inteqal announcement.${cleanReason ? ` Reason: ${cleanReason}` : ''}`,
    });

    if (existing?.submittedByUid) {
      void publishCityNotification({
        targetUid: existing.submittedByUid,
        city: existing.city || 'Mumbai',
        title:
          moderationStatus === 'approved'
            ? `Inteqal Approved: ${existing.deceasedName}`
            : `Inteqal Update: ${existing.deceasedName}`,
        message:
          moderationStatus === 'approved'
            ? `Your Urgent Inteqal announcement for ${existing.deceasedName} is now live.`
            : `Your Inteqal submission was not approved.${cleanReason ? ` Reason: ${cleanReason}` : ''}`,
        type: moderationStatus === 'approved' ? 'announcement' : 'update',
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `inteqalAnnouncements/${announcementId}`);
  }
}

export async function adminUpdateInteqalStatus(
  announcementId: string,
  status: InteqalAnnouncement['status']
): Promise<void> {
  try {
    const ref = doc(db, 'inteqalAnnouncements', announcementId);
    const snap = await getDoc(ref);
    const existing = snap.exists() ? (snap.data() as InteqalAnnouncement) : null;
    await updateDoc(ref, {
      status,
      ...(status === 'published' ? { moderationStatus: 'approved', rejectionReason: deleteField() } : {}),
      updatedAt: serverTimestamp(),
    });
    const action: ModerationActionType =
      status === 'archived' ? 'archived' : 'republished';
    await recordModerationHistory({
      targetType: 'inteqal',
      targetId: announcementId,
      targetTitle: existing?.deceasedName || 'Inteqal Announcement',
      categoryLabel: 'Inteqal',
      action,
      changesSummary: `Status updated from ${existing?.status || 'unknown'} to ${status}.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `inteqalAnnouncements/${announcementId}`);
  }
}

export async function deleteInteqalAnnouncement(announcementId: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error('Please sign in with your verified account before deleting an Inteqal listing.');
  }
  try {
    const ref = doc(db, 'inteqalAnnouncements', announcementId);
    const snap = await getDoc(ref);
    const existing = snap.exists() ? (snap.data() as InteqalAnnouncement) : null;
    const isAdminUser = await checkIsAdmin(currentUser.uid, currentUser.email);
    if (isAdminUser) {
      await cascadeDeleteInteqalRelations(announcementId);
    } else {
      await deleteDoc(getPrivateContactDocRef('inteqal', announcementId)).catch(() => undefined);
    }
    clearPrivateContactCache('inteqal', announcementId);
    await deleteDoc(ref);
    if (existing) {
      await deleteListingStoragePhotos([existing.photoUrl, existing.imageUrl, existing.thumbnailUrl]);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `inteqalAnnouncements/${announcementId}`);
  }
}

export async function adminDeleteInteqalAnnouncement(announcementId: string): Promise<void> {
  try {
    const ref = doc(db, 'inteqalAnnouncements', announcementId);
    const snap = await getDoc(ref);
    const existing = snap.exists() ? (snap.data() as InteqalAnnouncement) : null;
    await cascadeDeleteInteqalRelations(announcementId);
    await deleteDoc(ref);
    if (existing) {
      await deleteListingStoragePhotos([existing.photoUrl, existing.imageUrl, existing.thumbnailUrl]);
    }
    await recordModerationHistory({
      targetType: 'inteqal',
      targetId: announcementId,
      targetTitle: existing?.deceasedName || 'Inteqal Announcement',
      categoryLabel: 'Inteqal',
      action: 'deleted',
      changesSummary: `Deleted Inteqal announcement${existing?.city ? ` (${existing.city})` : ''}.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `inteqalAnnouncements/${announcementId}`);
  }
}

function sanitizeSubcategoriesList(items: EventSubcategory[]): EventSubcategory[] {
  const seenNames = new Set<string>();
  const cleaned: EventSubcategory[] = [];
  const sorted = [...items].sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));

  for (const item of sorted) {
    const trimmedName = clampStr(item.name, BLUEPRINT_LIMITS.subcategoryMax);
    if (!trimmedName) continue;
    const key = trimmedName.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);

    const safeId =
      item.id && BLUEPRINT_LIMITS.idPattern.test(item.id)
        ? item.id.slice(0, BLUEPRINT_LIMITS.idMax)
        : sanitizeDocId('sub');
    const trimmedDesc = clampStr(item.description, BLUEPRINT_LIMITS.subcategoryDescMax);

    cleaned.push({
      id: safeId,
      name: trimmedName,
      ...(trimmedDesc ? { description: trimmedDesc } : {}),
      isActive: Boolean(item.isActive),
      sortOrder: cleaned.length + 1,
    });

    if (cleaned.length >= BLUEPRINT_LIMITS.subcategoryListMax) break;
  }

  return cleaned;
}

async function ensureCategoryDocExistsForUpdate(categoryId: string): Promise<void> {
  const catRef = doc(db, 'categories', categoryId);
  const existingSnap = await getDoc(catRef);
  if (existingSnap.exists()) return;
  const starter = INITIAL_CATEGORIES.find((c) => c.id === categoryId);
  if (!starter) {
    throw new Error('Category document was not found in Firestore.');
  }
  await setDoc(catRef, {
    id: starter.id,
    name: clampStr(starter.name, 60),
    ...(starter.nameHi ? { nameHi: clampStr(starter.nameHi, 60) } : {}),
    ...(starter.nameUr ? { nameUr: clampStr(starter.nameUr, 60) } : {}),
    iconName: starter.iconName,
    colorHex: starter.colorHex,
    isActive: starter.isActive,
    sortOrder: starter.sortOrder,
    ...(Array.isArray(starter.subcategories)
      ? { subcategories: sanitizeSubcategoriesList(starter.subcategories) }
      : {}),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

async function batchUpdateEventsSubcategory(
  categoryId: string,
  fromName: string,
  toName: string
): Promise<number> {
  const normalizedFrom = fromName.trim();
  const normalizedTo = clampStr(toName, BLUEPRINT_LIMITS.subcategoryMax);
  if (!normalizedFrom || !normalizedTo || normalizedFrom === normalizedTo) return 0;

  const snap = await getDocs(
    query(collection(db, 'events'), where('categoryId', '==', categoryId))
  );
  const matchingDocs = snap.docs.filter((d) => {
    const sub = (d.data() as CommunityEvent).subcategory;
    return typeof sub === 'string' && sub.trim() === normalizedFrom;
  });

  for (let i = 0; i < matchingDocs.length; i += 450) {
    const chunk = matchingDocs.slice(i, i + 450);
    const batch = writeBatch(db);
    for (const d of chunk) {
      const legacyPatch = buildLegacyEventRepairPatch(d.id, d.data() as CommunityEvent);
      batch.update(doc(db, 'events', d.id), {
        ...legacyPatch,
        subcategory: normalizedTo,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  }
  return matchingDocs.length;
}

// Admin Operations
export async function adminSaveCategory(cat: Omit<EventCategory, 'createdAt' | 'updatedAt'>, isNew: boolean): Promise<void> {
  const id = isNew ? sanitizeDocId('cat') : cat.id;
  try {
    if (isNew) {
      await setDoc(doc(db, 'categories', id), {
        id,
        name: clampStr(cat.name, 60),
        ...(cat.nameHi?.trim() ? { nameHi: clampStr(cat.nameHi, 60) } : {}),
        ...(cat.nameUr?.trim() ? { nameUr: clampStr(cat.nameUr, 60) } : {}),
        iconName: cat.iconName,
        colorHex: cat.colorHex,
        isActive: cat.isActive,
        sortOrder: cat.sortOrder,
        ...(Array.isArray(cat.subcategories)
          ? { subcategories: sanitizeSubcategoriesList(cat.subcategories) }
          : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await ensureCategoryDocExistsForUpdate(id);
      await updateDoc(doc(db, 'categories', id), {
        name: clampStr(cat.name, 60),
        ...(cat.nameHi?.trim() ? { nameHi: clampStr(cat.nameHi, 60) } : { nameHi: deleteField() }),
        ...(cat.nameUr?.trim() ? { nameUr: clampStr(cat.nameUr, 60) } : { nameUr: deleteField() }),
        iconName: cat.iconName,
        colorHex: cat.colorHex,
        isActive: cat.isActive,
        sortOrder: cat.sortOrder,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `categories/${id}`);
  }
}

export async function adminSaveCategorySubcategories(
  categoryId: string,
  subcategories: EventSubcategory[]
): Promise<void> {
  try {
    await ensureCategoryDocExistsForUpdate(categoryId);
    const sanitized = sanitizeSubcategoriesList(subcategories);
    await updateDoc(doc(db, 'categories', categoryId), {
      subcategories: sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `categories/${categoryId}`);
  }
}

export async function adminRenameSubcategoryAndSyncEvents(
  categoryId: string,
  subcategories: EventSubcategory[],
  oldName: string,
  newName: string,
  syncEvents: boolean
): Promise<number> {
  try {
    await ensureCategoryDocExistsForUpdate(categoryId);
    const sanitized = sanitizeSubcategoriesList(subcategories);
    await updateDoc(doc(db, 'categories', categoryId), {
      subcategories: sanitized,
      updatedAt: serverTimestamp(),
    });
    if (syncEvents && oldName.trim() !== newName.trim()) {
      return await batchUpdateEventsSubcategory(categoryId, oldName, newName);
    }
    return 0;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `categories/${categoryId}`);
  }
}

export async function adminDeleteSubcategoryWithReassignment(
  categoryId: string,
  remainingSubcategories: EventSubcategory[],
  deletedName: string,
  reassignToName?: string
): Promise<number> {
  try {
    let reassignedCount = 0;
    if (reassignToName && reassignToName.trim() && reassignToName.trim() !== deletedName.trim()) {
      reassignedCount = await batchUpdateEventsSubcategory(categoryId, deletedName, reassignToName);
    }
    await ensureCategoryDocExistsForUpdate(categoryId);
    const sanitized = sanitizeSubcategoriesList(remainingSubcategories);
    await updateDoc(doc(db, 'categories', categoryId), {
      subcategories: sanitized,
      updatedAt: serverTimestamp(),
    });
    return reassignedCount;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `categories/${categoryId}`);
  }
}

export async function adminSaveCity(city: Omit<CityItem, 'createdAt'>, isNew: boolean): Promise<void> {
  const id = isNew ? sanitizeDocId('city') : city.id;
  try {
    if (isNew) {
      await setDoc(doc(db, 'cities', id), {
        ...city,
        id,
        name: clampStr(city.name, 80),
        state: clampStr(city.state, 80),
        country: clampStr(city.country, 80),
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'cities', id), {
        name: clampStr(city.name, 80),
        state: clampStr(city.state, 80),
        country: clampStr(city.country, 80),
        isActive: city.isActive,
        sortOrder: city.sortOrder,
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `cities/${id}`);
  }
}

export async function adminUpdateBanner(
  bannerId: string,
  updates: Partial<
    Pick<
      PromotionalBanner,
      | 'status'
      | 'startDate'
      | 'endDate'
      | 'durationDays'
      | 'city'
      | 'placement'
      | 'linkUrl'
      | 'title'
      | 'subtitle'
      | 'tagline'
      | 'businessName'
      | 'imageUrl'
      | 'mobileImageUrl'
      | 'desktopImageUrl'
      | 'priceInr'
      | 'paymentStatus'
      | 'paymentReference'
      | 'adminNote'
      | 'rejectionReason'
    >
  > & {
    contactPhone?: string;
    ownerUid?: string;
  }
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.startDate !== undefined) payload.startDate = updates.startDate;
    if (updates.endDate !== undefined) payload.endDate = updates.endDate;
    if (updates.durationDays !== undefined) payload.durationDays = updates.durationDays;
    if (updates.city !== undefined) payload.city = clampStr(updates.city, 80);
    if (updates.placement !== undefined) payload.placement = updates.placement;
    if (updates.title !== undefined) payload.title = clampStr(updates.title, 120);
    if (updates.subtitle !== undefined) {
      const cleanSub = clampStr(updates.subtitle, 220);
      payload.subtitle = cleanSub ? cleanSub : deleteField();
    }
    if (updates.tagline !== undefined) {
      const cleanTag = clampStr(updates.tagline.replace(/\s+/g, ' ').trim(), PROMOTION_TAGLINE_MAX_LEN);
      payload.tagline = cleanTag ? cleanTag : deleteField();
    }
    if (updates.businessName !== undefined) {
      const cleanBiz = clampStr(updates.businessName.trim(), PROMOTION_BRAND_MAX_LEN);
      if (cleanBiz) {
        payload.businessName = cleanBiz;
        if (updates.title === undefined) {
          payload.title = cleanBiz;
        }
      } else {
        payload.businessName = deleteField();
      }
    }
    if (updates.mobileImageUrl !== undefined) {
      const cleanMobile = clampStr(updates.mobileImageUrl, BLUEPRINT_LIMITS.bannerImageMax);
      if (cleanMobile) {
        payload.mobileImageUrl = cleanMobile;
        payload.imageUrl = cleanMobile;
      }
    } else if (updates.imageUrl !== undefined) {
      const cleanImg = clampStr(updates.imageUrl, BLUEPRINT_LIMITS.bannerImageMax);
      if (cleanImg) payload.imageUrl = cleanImg;
    }
    if (updates.desktopImageUrl !== undefined) {
      const cleanDesktop = clampStr(updates.desktopImageUrl, BLUEPRINT_LIMITS.bannerImageMax);
      payload.desktopImageUrl = cleanDesktop ? cleanDesktop : deleteField();
    }
    if (updates.priceInr !== undefined && Number.isFinite(updates.priceInr)) {
      payload.priceInr = Math.max(0, Math.round(updates.priceInr));
    }
    if (updates.paymentStatus !== undefined) {
      payload.paymentStatus = updates.paymentStatus;
    }
    if (updates.paymentReference !== undefined) {
      const cleanRef = clampStr(updates.paymentReference.trim(), 80);
      payload.paymentReference = cleanRef ? cleanRef : deleteField();
    }
    if (updates.adminNote !== undefined) {
      const cleanNote = clampStr(updates.adminNote.trim(), 500);
      payload.adminNote = cleanNote ? cleanNote : deleteField();
    }
    if (updates.rejectionReason !== undefined) {
      const cleanReason = clampStr(updates.rejectionReason.trim(), 300);
      payload.rejectionReason = cleanReason ? cleanReason : deleteField();
    }
    if (updates.linkUrl !== undefined) {
      const trimmed = updates.linkUrl.trim();
      if (!trimmed) {
        payload.linkUrl = deleteField();
      } else {
        const safeUrl = sanitizeHttpsPromotionUrl(trimmed);
        if (!safeUrl) {
          throw new Error('Please enter a valid https:// link (website, Instagram, Facebook, or WhatsApp).');
        }
        payload.linkUrl = clampStr(safeUrl, PROMOTION_LINK_MAX_LEN);
      }
    }

    const batch = writeBatch(db);
    batch.update(doc(db, 'banners', bannerId), payload);

    if (updates.contactPhone !== undefined && updates.contactPhone.trim()) {
      const digits = normalizePhone10Digits(updates.contactPhone);
      if (!isValidPhone10Digits(digits)) {
        throw new Error('Please enter a valid 10-digit mobile number.');
      }
      batch.set(
        getPrivateContactDocRef('banner', bannerId),
        {
          contactNumber: digits,
          ownerUid: updates.ownerUid || auth.currentUser?.uid || 'admin',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      primePrivateContactCache('banner', bannerId, digits);
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `banners/${bannerId}`);
  }
}

export async function markExpiredBannersBatch(bannerIds: string[]): Promise<void> {
  const unique = Array.from(new Set(bannerIds.filter(Boolean)));
  if (unique.length === 0) return;
  try {
    const batch = writeBatch(db);
    for (const id of unique.slice(0, 200)) {
      batch.update(doc(db, 'banners', id), {
        status: 'expired',
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch {
    // Non-blocking background sync
  }
}

export async function adminDeleteBanner(bannerId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'banners', bannerId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `banners/${bannerId}`);
  }
}

export async function adminUpdateEventModeration(
  eventId: string,
  updates: Partial<Pick<CommunityEvent, 'status' | 'moderationStatus' | 'rejectionReason'>>
): Promise<void> {
  try {
    const ref = doc(db, 'events', eventId);
    const snap = await getDoc(ref);
    const existing = snap.exists() ? (snap.data() as CommunityEvent) : null;
    const legacyPatch = buildLegacyEventRepairPatch(eventId, existing);
    const normalizedUpdates: Partial<Pick<CommunityEvent, 'status' | 'moderationStatus' | 'rejectionReason'>> = {
      ...updates,
      ...(existing?.visibility === 'private' && updates.moderationStatus === 'approved'
        ? { moderationStatus: 'private_live' }
        : {}),
    };
    const { rejectionReason: rawRejectionReason, ...restUpdates } = normalizedUpdates;
    const cleanReason = clampStr(rawRejectionReason, BLUEPRINT_LIMITS.rejectionReasonMax);

    const rejectionPatch: Record<string, unknown> =
      normalizedUpdates.moderationStatus === 'rejected'
        ? cleanReason
          ? { rejectionReason: cleanReason }
          : { rejectionReason: deleteField() }
        : normalizedUpdates.moderationStatus === 'approved' ||
          normalizedUpdates.moderationStatus === 'pending' ||
          normalizedUpdates.moderationStatus === 'private_live'
        ? { rejectionReason: deleteField() }
        : {};

    await updateDoc(ref, {
      ...legacyPatch,
      ...restUpdates,
      ...rejectionPatch,
      updatedAt: serverTimestamp(),
    });

    const resultingStatus = normalizedUpdates.status || existing?.status;
    const creatorUid = existing?.createdBy || existing?.organizerId || '';

    if (
      existing &&
      existing.visibility !== 'private' &&
      normalizedUpdates.moderationStatus === 'approved' &&
      existing.moderationStatus !== 'approved'
    ) {
      if (resultingStatus === 'published') {
        try {
          const notifCity = existing.city || 'Mumbai';
          const placeSuffix = existing.venueName
            ? ` at ${existing.venueName}`
            : existing.city
            ? ` in ${existing.city}`
            : '';
          await publishCityNotification({
            targetUid: 'all',
            city: notifCity,
            title: existing.city
              ? `New Event in ${existing.city}: ${existing.title}`
              : `New Event: ${existing.title}`,
            message: `${existing.categoryName}${existing.subcategory ? ` (${existing.subcategory})` : ''} on ${existing.expiredDate || existing.eventDate}${placeSuffix}. Confirm your attendance.`,
            type: 'new_event',
            eventId,
          });
        } catch {
          // Non-blocking notification failure should not fail approval
        }
      }
      if (creatorUid) {
        try {
          await publishCityNotification({
            targetUid: creatorUid,
            city: existing.city || 'India',
            title: clampStr(`Listing Approved: ${existing.title}`, 140),
            message: clampStr(
              `Your listing "${existing.title}" has been approved by Admin and is now live.`,
              400
            ),
            type: 'update',
            eventId,
          });
        } catch {
          // Non-blocking notification failure should not fail approval
        }
      }
    }

    if (
      existing &&
      updates.moderationStatus === 'rejected' &&
      existing.moderationStatus !== 'rejected' &&
      creatorUid
    ) {
      try {
        await publishCityNotification({
          targetUid: creatorUid,
          city: existing.city || 'India',
          title: clampStr(`Listing Rejected: ${existing.title}`, 140),
          message: clampStr(
            cleanReason
              ? `Your listing "${existing.title}" was rejected by Admin. Reason: ${cleanReason}`
              : `Your listing "${existing.title}" was rejected by Admin.`,
            400
          ),
          type: 'update',
          eventId,
        });
      } catch {
        // Non-blocking notification failure should not fail rejection
      }
    }

    const action: ModerationActionType =
      updates.status === 'cancelled'
        ? 'cancelled'
        : updates.moderationStatus === 'rejected'
        ? 'rejected'
        : updates.status === 'published' && existing?.status === 'cancelled'
        ? 'republished'
        : 'approved';
    const summaryParts: string[] = [];
    if (updates.moderationStatus) {
      summaryParts.push(`moderation: ${existing?.moderationStatus || 'pending'} -> ${updates.moderationStatus}`);
    }
    if (updates.status) {
      summaryParts.push(`status: ${existing?.status || 'unknown'} -> ${updates.status}`);
    }
    if (updates.moderationStatus === 'rejected' && cleanReason) {
      summaryParts.push(`reason: "${cleanReason}"`);
    }
    await recordModerationHistory({
      targetType: 'event',
      targetId: eventId,
      targetTitle: existing?.title || 'Community Event',
      categoryLabel: existing
        ? `${existing.categoryName}${existing.subcategory ? ` · ${existing.subcategory}` : ''}`
        : undefined,
      action,
      changesSummary: summaryParts.length > 0 ? `Updated ${summaryParts.join(', ')}.` : 'Updated moderation status.',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `events/${eventId}`);
  }
}

function isFirebaseStorageAssetUrl(url: string | undefined | null): url is string {
  const trimmed = (url || '').trim();
  if (!trimmed || trimmed.startsWith('data:')) return false;
  return (
    trimmed.startsWith('gs://') ||
    /^https:\/\/firebasestorage\.googleapis\.com\//i.test(trimmed) ||
    /^https:\/\/storage\.googleapis\.com\//i.test(trimmed) ||
    /\.firebasestorage\.app\//i.test(trimmed)
  );
}

export async function deleteListingStoragePhotos(
  urls: Array<string | undefined | null>
): Promise<number> {
  const uniqueUrls = Array.from(
    new Set(urls.filter((u): u is string => isFirebaseStorageAssetUrl(u)))
  );
  if (uniqueUrls.length === 0) return 0;

  let deletedCount = 0;
  for (const url of uniqueUrls) {
    try {
      await deleteObject(storageRef(storage, url));
      deletedCount += 1;
    } catch {
      // Ignore missing objects (storage/object-not-found) or non-removable external URLs
    }
  }
  return deletedCount;
}

async function commitDocRefDeletions(refs: Array<ReturnType<typeof doc>>): Promise<number> {
  if (refs.length === 0) return 0;
  let total = 0;
  for (let i = 0; i < refs.length; i += 400) {
    const chunk = refs.slice(i, i + 400);
    const batch = writeBatch(db);
    chunk.forEach((r) => batch.delete(r));
    await batch.commit();
    total += chunk.length;
  }
  return total;
}

async function cascadeDeleteEventRelations(
  eventId: string,
  options: { privateToken?: string; includeAdminRecords?: boolean } = {}
): Promise<number> {
  const refsToDelete: Array<ReturnType<typeof doc>> = [
    getPrivateContactDocRef('event', eventId),
  ];

  try {
    const invitedSnap = await getDocs(collection(db, 'events', eventId, 'invitedUsers'));
    invitedSnap.docs.forEach((d) => refsToDelete.push(d.ref));
  } catch {
    // Non-blocking if subcollection is inaccessible or empty
  }

  if (options.privateToken && options.privateToken.length >= 16) {
    refsToDelete.push(doc(db, 'privateInvites', options.privateToken));
  }

  if (options.includeAdminRecords) {
    const [attSnap, repSnap, notifSnap] = await Promise.all([
      getDocs(query(collection(db, 'attendance'), where('eventId', '==', eventId))).catch(() => null),
      getDocs(query(collection(db, 'reports'), where('targetId', '==', eventId))).catch(() => null),
      getDocs(query(collection(db, 'notifications'), where('eventId', '==', eventId))).catch(() => null),
    ]);
    attSnap?.docs.forEach((d) => refsToDelete.push(d.ref));
    repSnap?.docs.forEach((d) => {
      if ((d.data() as ListingReport).targetType === 'event') {
        refsToDelete.push(d.ref);
      }
    });
    notifSnap?.docs.forEach((d) => refsToDelete.push(d.ref));
  }

  clearPrivateContactCache('event', eventId);
  return await commitDocRefDeletions(refsToDelete);
}

async function cascadeDeleteInteqalRelations(announcementId: string): Promise<number> {
  const refs: Array<ReturnType<typeof doc>> = [
    getPrivateContactDocRef('inteqal', announcementId),
  ];
  const repSnap = await getDocs(
    query(collection(db, 'reports'), where('targetId', '==', announcementId))
  ).catch(() => null);
  if (repSnap) {
    repSnap.docs
      .filter((d) => (d.data() as ListingReport).targetType === 'inteqal')
      .forEach((d) => refs.push(d.ref));
  }
  clearPrivateContactCache('inteqal', announcementId);
  return await commitDocRefDeletions(refs);
}

export async function deleteCommunityEvent(eventId: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error('Please sign in with your verified account before deleting an event.');
  }
  try {
    const ref = doc(db, 'events', eventId);
    const snap = await getDoc(ref);
    const existing = snap.exists() ? (snap.data() as CommunityEvent) : null;
    const isAdminUser = await checkIsAdmin(currentUser.uid, currentUser.email);

    await cascadeDeleteEventRelations(eventId, {
      privateToken: existing?.privateToken,
      includeAdminRecords: isAdminUser,
    });
    await deleteDoc(ref);
    if (existing) {
      await deleteListingStoragePhotos([
        existing.imageUrl,
        existing.posterUrl,
        existing.thumbnailUrl,
        existing.deceasedPhoto,
      ]);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `events/${eventId}`);
  }
}

export async function adminDeleteEvent(eventId: string): Promise<void> {
  try {
    const ref = doc(db, 'events', eventId);
    const snap = await getDoc(ref);
    const existing = snap.exists() ? (snap.data() as CommunityEvent) : null;
    await cascadeDeleteEventRelations(eventId, {
      privateToken: existing?.privateToken,
      includeAdminRecords: true,
    });
    await deleteDoc(ref);
    if (existing) {
      await deleteListingStoragePhotos([
        existing.imageUrl,
        existing.posterUrl,
        existing.thumbnailUrl,
        existing.deceasedPhoto,
      ]);
    }
    await recordModerationHistory({
      targetType: 'event',
      targetId: eventId,
      targetTitle: existing?.title || 'Community Event',
      categoryLabel: existing
        ? `${existing.categoryName}${existing.subcategory ? ` · ${existing.subcategory}` : ''}`
        : undefined,
      action: 'deleted',
      changesSummary: `Deleted event listing${existing?.city ? ` in ${existing.city}` : ''}.`,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `events/${eventId}`);
  }
}

export function subscribeExpiredListingStatsAdmin(
  onData: (items: ExpiredListingStat[]) => void,
  options?: { maxLimit?: number; onRawCount?: (count: number) => void }
): Unsubscribe {
  const path = 'expiredListingStats';
  const effectiveLimit =
    typeof options?.maxLimit === 'number' && options.maxLimit > 0 ? options.maxLimit : 200;
  return onSnapshot(
    query(collection(db, path), limit(effectiveLimit)),
    (snap) => {
      options?.onRawCount?.(snap.docs.length);
      const items = snap.docs
        .map((d) => d.data() as ExpiredListingStat)
        .sort((a, b) => extractCreatedAtMs(b.archivedAt) - extractCreatedAtMs(a.archivedAt));
      onData(items);
    },
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

export async function cleanupExpiredListingsAndMedia(): Promise<CleanupExpiredResult> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error('Verified Admin authentication required.');
  }
  const isAdminUser = await checkIsAdmin(currentUser.uid, currentUser.email);
  if (!isAdminUser) {
    throw new Error('Only Admin can run expired listing cleanup.');
  }

  const nowMs = Date.now();
  const [eventsSnap, inteqalSnap] = await Promise.all([
    getDocs(collection(db, 'events')),
    getDocs(collection(db, 'inteqalAnnouncements')),
  ]);

  let deletedEvents = 0;
  let deletedInteqal = 0;
  let statsRecorded = 0;
  let deletedLinkedDocs = 0;
  let deletedStorageFiles = 0;

  for (const evDoc of eventsSnap.docs) {
    const ev = evDoc.data() as CommunityEvent;
    if (!isEventExpiredForCleanup(ev, nowMs)) continue;

    // 1. Archive anonymized stat before deleting listing (zero PII)
    const statId = `stat_ev_${ev.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 110)}`;
    const statDate = isValidYyyyMmDd(ev.eventDate) ? ev.eventDate : getTodayYyyyMmDd();
    const statCategory = clampStr(ev.categoryName || ev.category || 'Event', 80) || 'Event';
    const statCity = clampStr(ev.city || 'India', 80) || 'India';
    await setDoc(doc(db, 'expiredListingStats', statId), {
      id: statId,
      listingType: 'event',
      ...(ev.categoryId && BLUEPRINT_LIMITS.idPattern.test(ev.categoryId)
        ? { categoryId: ev.categoryId.slice(0, BLUEPRINT_LIMITS.idMax) }
        : {}),
      category: statCategory,
      city: statCity,
      date: statDate,
      yesCount: Math.max(0, Math.round(Number(ev.yesCount || 0))),
      archivedAt: serverTimestamp(),
    });
    statsRecorded += 1;

    // 2. Delete Storage images
    deletedStorageFiles += await deleteListingStoragePhotos([
      ev.imageUrl,
      ev.posterUrl,
      ev.thumbnailUrl,
      ev.deceasedPhoto,
    ]);

    // 3. Cascade delete attendance, reports, notifications, privateInvites, invitedUsers
    deletedLinkedDocs += await cascadeDeleteEventRelations(evDoc.id, {
      privateToken: ev.privateToken,
      includeAdminRecords: true,
    });

    // 4. Delete event doc
    await deleteDoc(evDoc.ref);
    deletedEvents += 1;
  }

  for (const intDoc of inteqalSnap.docs) {
    const item = intDoc.data() as InteqalAnnouncement;
    if (item.status === 'archived') continue;
    const expiryMs = getInteqalExpiryMs(item);
    if (expiryMs === null || nowMs < expiryMs) continue;

    // 1. Archive anonymized stat (zero PII)
    const statId = `stat_int_${item.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 110)}`;
    const statDate = isValidYyyyMmDd(item.burialDate) ? item.burialDate : getTodayYyyyMmDd();
    const statCity = clampStr(item.city || 'India', 80) || 'India';
    await setDoc(doc(db, 'expiredListingStats', statId), {
      id: statId,
      listingType: 'inteqal',
      categoryId: 'cat_intaqal',
      category: 'Inteqal',
      city: statCity,
      date: statDate,
      yesCount: 0,
      archivedAt: serverTimestamp(),
    });
    statsRecorded += 1;

    // 2. Delete Storage images
    deletedStorageFiles += await deleteListingStoragePhotos([
      item.photoUrl,
      item.imageUrl,
      item.thumbnailUrl,
    ]);

    // 3. Cascade delete reports
    deletedLinkedDocs += await cascadeDeleteInteqalRelations(intDoc.id);

    // 4. Delete Inteqal doc
    await deleteDoc(intDoc.ref);
    deletedInteqal += 1;
  }

  if (deletedEvents > 0 || deletedInteqal > 0) {
    await recordModerationHistory({
      targetType: deletedEvents > 0 ? 'event' : 'inteqal',
      targetId: `cleanup_${Date.now()}`,
      targetTitle: 'Expired Listings Cleanup',
      categoryLabel: 'System Maintenance',
      action: 'deleted',
      changesSummary: `Cleaned up ${deletedEvents} event(s) and ${deletedInteqal} Inteqal announcement(s), archived ${statsRecorded} stat(s), removed ${deletedLinkedDocs} linked doc(s) & ${deletedStorageFiles} media file(s).`,
    });
  }

  return {
    deletedEvents,
    deletedInteqal,
    statsRecorded,
    deletedLinkedDocs,
    deletedStorageFiles,
  };
}

export async function processWeeklyRecurringEvents(
  eventsList: CommunityEvent[],
  currentUid: string,
  isAdmin: boolean,
  attemptedKeys: Set<string>
): Promise<number> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser) || !currentUid) {
    return 0;
  }

  const nowMs = Date.now();
  let createdCount = 0;

  for (const ev of eventsList) {
    if (!ev.repeatWeekly || ev.repeatNextCreated) continue;
    if (ev.status !== 'published' && ev.status !== 'live') continue;
    if (ev.moderationStatus === 'rejected') continue;
    if (!isEventEnded(ev, nowMs)) continue;

    const isOwner =
      ev.userId === currentUid || ev.createdBy === currentUid || ev.organizerId === currentUid;
    if (!isAdmin && !isOwner) continue;

    const attemptKey = `${ev.id}_${ev.eventDate}`;
    if (attemptedKeys.has(attemptKey)) continue;
    attemptedKeys.add(attemptKey);

    try {
      const nextDates = computeNextWeeklyDates(ev.eventDate, ev.endDate);
      const nextId = buildWeeklyInstanceDocId(ev.id, nextDates.eventDate);
      const parentRef = doc(db, 'events', ev.id);
      const parentContactRef = getPrivateContactDocRef('event', ev.id);
      const nextRef = doc(db, 'events', nextId);
      const nextContactRef = getPrivateContactDocRef('event', nextId);

      const didCreate = await runTransaction(db, async (tx) => {
        const [parentSnap, parentContactSnap, nextSnap] = await Promise.all([
          tx.get(parentRef),
          tx.get(parentContactRef),
          tx.get(nextRef),
        ]);
        if (!parentSnap.exists()) return false;
        const parent = parentSnap.data() as CommunityEvent;
        if (!parent.repeatWeekly || parent.repeatNextCreated) return false;

        if (!nextSnap.exists()) {
          const nextEndMs = computeEventEndDateTimeMs({
            categoryId: parent.categoryId,
            categoryName: parent.categoryName,
            eventDate: nextDates.eventDate,
            endDate: nextDates.endDate,
            fatehaDays: parent.fatehaDays,
            startTime: parent.startTime,
            endTime: parent.endTime,
            status: 'published',
          });
          const nextExpireMs = nextEndMs !== null ? nextEndMs + 24 * 60 * 60 * 1000 : null;

          const isPrivate = parent.visibility === 'private';
          const nextModeration: ModerationStatus = isPrivate
            ? 'private_live'
            : isAdmin
            ? 'approved'
            : parent.moderationStatus === 'approved'
            ? 'pending'
            : parent.moderationStatus;

          const resolvedContact =
            (parentContactSnap.exists()
              ? (parentContactSnap.data() as Partial<PrivateContactRecord>).contactNumber
              : parent.contactNumber) || '';
          const cleanContact = clampStr(resolvedContact, BLUEPRINT_LIMITS.contactMax);

          const nextDoc: Record<string, unknown> = {
            id: nextId,
            title: parent.title,
            categoryId: parent.categoryId,
            categoryName: parent.categoryName,
            category: parent.category || parent.categoryName,
            description: parent.description,
            audienceType: parent.audienceType,
            eventDate: nextDates.eventDate,
            ...(nextDates.endDate ? { endDate: nextDates.endDate } : {}),
            ...(parent.startTime ? { startTime: parent.startTime } : {}),
            ...(parent.endTime ? { endTime: parent.endTime } : {}),
            ...(nextEndMs !== null ? { endDateTime: Timestamp.fromMillis(nextEndMs) } : {}),
            ...(nextExpireMs !== null ? { expireAt: Timestamp.fromMillis(nextExpireMs) } : {}),
            ...(parent.subcategory ? { subcategory: parent.subcategory } : {}),
            ...(parent.subcategoryCustomName ? { subcategoryCustomName: parent.subcategoryCustomName } : {}),
            ...(parent.posterUrl ? { posterUrl: parent.posterUrl } : {}),
            ...(parent.imageUrl ? { imageUrl: parent.imageUrl } : {}),
            ...(parent.thumbnailUrl ? { thumbnailUrl: parent.thumbnailUrl } : {}),
            ...(parent.imageType ? { imageType: parent.imageType } : {}),
            ...(parent.preacherName ? { preacherName: parent.preacherName } : {}),
            ...(parent.madhkhwanNames?.length ? { madhkhwanNames: parent.madhkhwanNames } : {}),
            ...(parent.nauhakhwanNames?.length ? { nauhakhwanNames: parent.nauhakhwanNames } : {}),
            ...(parent.anjumanGroups?.length ? { anjumanGroups: parent.anjumanGroups } : {}),
            userId: parent.userId || parent.organizerId,
            createdBy: parent.createdBy || parent.organizerId,
            organizerId: parent.organizerId,
            ...(parent.organizerName ? { organizerName: parent.organizerName } : {}),
            contactVisibility: normalizeContactVisibility(parent),
            ...(parent.city ? { city: parent.city } : {}),
            ...(parent.venueName ? { venueName: parent.venueName } : {}),
            ...(parent.address ? { address: parent.address } : {}),
            ...(parent.mapQuery ? { mapQuery: parent.mapQuery } : {}),
            ...(typeof parent.latitude === 'number' ? { latitude: parent.latitude } : {}),
            ...(typeof parent.longitude === 'number' ? { longitude: parent.longitude } : {}),
            foodAvailable: Boolean(parent.foodAvailable),
            ...(parent.foodAvailable && parent.foodDetails ? { foodDetails: parent.foodDetails } : {}),
            ...(normalizeEventParkingAvailability(parent.parkingAvailability)
              ? { parkingAvailability: normalizeEventParkingAvailability(parent.parkingAvailability) }
              : {}),
            ...(parent.additionalInfo ? { additionalInfo: parent.additionalInfo } : {}),
            paymentStatus: 'exempt',
            paymentGateway: 'manual_exempt',
            status: 'published',
            moderationStatus: nextModeration,
            visibility: isPrivate ? 'private' : 'public',
            ...(isPrivate && parent.privateToken ? { privateToken: parent.privateToken, inviteLinkActive: true } : {}),
            ...(parent.isVerifiedOrganizer ? { isVerifiedOrganizer: true } : {}),
            repeatWeekly: true,
            repeatParentId: parent.id,
            repeatNextCreated: false,
            yesCount: 0,
            noCount: 0,
            maybeCount: 0,
            totalResponses: 0,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          tx.set(nextRef, nextDoc);
          if (cleanContact.length >= 6) {
            tx.set(nextContactRef, {
              contactNumber: cleanContact,
              ownerUid: parent.organizerId,
              updatedAt: serverTimestamp(),
            });
          }
        }

        tx.update(parentRef, {
          repeatNextCreated: true,
          status: 'completed',
          updatedAt: serverTimestamp(),
        });
        return !nextSnap.exists();
      });

      if (didCreate) createdCount += 1;
    } catch {
      // Release lock only if transient failure so future checks can retry safely
      attemptedKeys.delete(attemptKey);
    }
  }

  return createdCount;
}

export async function adminUpdateUserRole(
  userId: string,
  role: UserProfile['role'],
  isActive: boolean
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error('Please sign in with a verified account to manage users.');
  }
  const callerIsOwner = isPlatformOwnerEmail(currentUser.email);

  try {
    const userRef = doc(db, 'users', userId);
    const targetSnap = await getDoc(userRef);
    if (!targetSnap.exists()) {
      throw new Error('User profile does not exist.');
    }
    const existingProfile = targetSnap.data() as UserProfile;

    if (!callerIsOwner) {
      if (existingProfile.role === 'admin' || existingProfile.role === 'owner') {
        throw new Error('Only the Platform Owner can modify Admin or Owner accounts.');
      }
      if (role !== 'member' && role !== 'organizer') {
        throw new Error('Only the Platform Owner can grant or revoke Admin privileges.');
      }
      await updateDoc(userRef, {
        role,
        isActive,
        updatedAt: serverTimestamp(),
      });
      invalidateUserProfileCache(userId);
      return;
    }

    if (existingProfile.role === 'owner' && role !== 'owner') {
      throw new Error('Platform Owner role cannot be revoked.');
    }

    const batch = writeBatch(db);
    batch.update(userRef, {
      role,
      isActive,
      updatedAt: serverTimestamp(),
    });

    const adminRef = doc(db, 'admins', userId);
    if (role === 'admin') {
      let email = '';
      try {
        const privSnap = await getDoc(doc(db, 'users', userId, 'private', 'info'));
        if (privSnap.exists()) {
          email = clampStr((privSnap.data() as UserPrivateInfo).email, 160);
        }
      } catch {
        email = '';
      }
      batch.set(adminRef, {
        uid: userId,
        email,
        grantedAt: serverTimestamp(),
      });
    } else if (role === 'member' || role === 'organizer') {
      batch.delete(adminRef);
    }

    await batch.commit();
    invalidateUserAccessRoleCache(userId);
    invalidateUserProfileCache(userId);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
  }
}

export async function adminUpdateUserLimit(
  userId: string,
  dailySubmissionLimit: number
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error('Please sign in with a verified account to manage user limits.');
  }
  const callerIsOwner = isPlatformOwnerEmail(currentUser.email);
  const cleanLimit = Math.min(100, Math.max(1, Math.round(dailySubmissionLimit)));

  try {
    const userRef = doc(db, 'users', userId);
    const targetSnap = await getDoc(userRef);
    if (!targetSnap.exists()) {
      throw new Error('User profile does not exist.');
    }
    const existingProfile = targetSnap.data() as UserProfile;
    if (!callerIsOwner && (existingProfile.role === 'admin' || existingProfile.role === 'owner')) {
      throw new Error('Only the Platform Owner can modify Admin or Owner accounts.');
    }
    await updateDoc(userRef, {
      dailySubmissionLimit: cleanLimit,
      updatedAt: serverTimestamp(),
    });
    invalidateUserProfileCache(userId);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
  }
}

export async function adminSetUserVerifiedOrganizer(
  userId: string,
  verified: boolean
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error('Please sign in with a verified account to manage Verified Organizers.');
  }
  const callerIsOwner = isPlatformOwnerEmail(currentUser.email);

  try {
    const userRef = doc(db, 'users', userId);
    const targetSnap = await getDoc(userRef);
    if (!targetSnap.exists()) {
      throw new Error('User profile does not exist.');
    }
    const existingProfile = targetSnap.data() as UserProfile;
    if (!callerIsOwner && (existingProfile.role === 'admin' || existingProfile.role === 'owner')) {
      throw new Error('Only the Platform Owner can modify Admin or Owner accounts.');
    }

    await updateDoc(userRef, {
      isVerifiedOrganizer: verified,
      updatedAt: serverTimestamp(),
    });
    invalidateUserProfileCache(userId);

    // Cascade verified badge state across user's listings & linked organizer records
    try {
      const refsToUpdate: ReturnType<typeof doc>[] = [];
      const seenEventIds = new Set<string>();
      const [evByOrgSnap, evByCreatorSnap, inteqalSnap, linkedOrgSnap] = await Promise.all([
        getDocs(query(collection(db, 'events'), where('organizerId', '==', userId))),
        getDocs(query(collection(db, 'events'), where('createdBy', '==', userId))),
        getDocs(query(collection(db, 'inteqalAnnouncements'), where('submittedByUid', '==', userId))),
        getDocs(query(collection(db, 'organizers'), where('linkedUid', '==', userId))),
      ]);

      for (const snap of [evByOrgSnap, evByCreatorSnap]) {
        snap.docs.forEach((d) => {
          if (!seenEventIds.has(d.id)) {
            seenEventIds.add(d.id);
            refsToUpdate.push(d.ref);
          }
        });
      }
      inteqalSnap.docs.forEach((d) => refsToUpdate.push(d.ref));

      for (let i = 0; i < refsToUpdate.length; i += 350) {
        const chunk = refsToUpdate.slice(i, i + 350);
        const batch = writeBatch(db);
        chunk.forEach((r) => {
          batch.update(r, {
            isVerifiedOrganizer: verified,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }

      if (!linkedOrgSnap.empty) {
        const orgBatch = writeBatch(db);
        linkedOrgSnap.docs.forEach((d) => {
          orgBatch.update(d.ref, {
            verified,
            updatedAt: serverTimestamp(),
          });
        });
        await orgBatch.commit();
      }
    } catch {
      // Non-blocking cascade; user's primary Verified flag is already updated
    }

    try {
      await publishCityNotification({
        targetUid: userId,
        city: existingProfile.city || 'Mumbai',
        title: verified
          ? 'Verified Organizer Badge Granted'
          : 'Verified Organizer Status Removed',
        message: verified
          ? getTranslations('en').commonMisc.verifiedGrantedNotif
          : getTranslations('en').commonMisc.verifiedRevokedNotif,
        type: 'announcement',
      });
    } catch {
      // Non-blocking notification failure
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
  }
}

export async function adminSaveAppSettings(settings: Omit<AppSettings, 'updatedAt'>): Promise<void> {
  try {
    const cleanFee =
      typeof settings.eventPublishingFeeInr === 'number' &&
      Number.isFinite(settings.eventPublishingFeeInr)
        ? Math.min(50000, Math.max(1, Math.round(settings.eventPublishingFeeInr)))
        : 199;
    const cleanTax =
      typeof settings.taxRatePercent === 'number' && Number.isFinite(settings.taxRatePercent)
        ? Math.min(30, Math.max(0, Number(settings.taxRatePercent.toFixed(2))))
        : 0;
    const cleanListingMode: ListingMode = settings.listingMode === 'paid' ? 'paid' : 'free';
    const cleanPlaceholderPrice =
      typeof settings.paidListingPlaceholderPriceInr === 'number' &&
      Number.isFinite(settings.paidListingPlaceholderPriceInr)
        ? Math.min(100000, Math.max(0, Math.round(settings.paidListingPlaceholderPriceInr)))
        : cleanFee;
    const cleanMonthlyPlanPrice =
      typeof settings.paidMonthlyPlanPriceInr === 'number' &&
      Number.isFinite(settings.paidMonthlyPlanPriceInr)
        ? Math.min(500000, Math.max(0, Math.round(settings.paidMonthlyPlanPriceInr)))
        : 999;
    await setDoc(doc(db, 'appSettings', settings.id), {
      id: settings.id,
      pastEventRetentionDays: Math.min(3650, Math.max(7, Math.round(settings.pastEventRetentionDays || 30))),
      autoArchivePastEvents: Boolean(settings.autoArchivePastEvents),
      defaultCity: clampStr(settings.defaultCity, BLUEPRINT_LIMITS.cityMax) || 'Mumbai',
      eventPublishingFeeInr: cleanFee,
      taxRatePercent: cleanTax,
      listingMode: cleanListingMode,
      paidListingPlaceholderPriceInr: cleanPlaceholderPrice,
      paidMonthlyPlanPriceInr: cleanMonthlyPlanPrice,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `appSettings/${settings.id}`);
  }
}

export async function updateUserDisplayPreferences(
  uid: string,
  prefs: {
    textSizePreference?: TextSizePreference;
    calendarDigitMode?: CalendarDigitMode;
    calendarShowHijri?: boolean;
  }
): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || currentUser.uid !== uid || !isFirebaseUserVerified(currentUser)) {
    return;
  }
  const patch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (
    prefs.textSizePreference === 'normal' ||
    prefs.textSizePreference === 'large' ||
    prefs.textSizePreference === 'xlarge'
  ) {
    patch.textSizePreference = prefs.textSizePreference;
  }
  if (prefs.calendarDigitMode === 'urdu' || prefs.calendarDigitMode === 'english') {
    patch.calendarDigitMode = prefs.calendarDigitMode;
  }
  if (typeof prefs.calendarShowHijri === 'boolean') {
    patch.calendarShowHijri = prefs.calendarShowHijri;
  }
  if (Object.keys(patch).length <= 1) return;

  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) return;
    await updateDoc(userRef, patch);
  } catch (err) {
    if (isFirestoreOfflineOrUnavailableError(err) || isFirestoreQuotaError(err)) {
      return;
    }
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function adminSaveHijriMonthStart(
  input: Omit<HijriMonthStartRecord, 'id' | 'updatedByUid' | 'createdAt' | 'updatedAt'>,
  adminUid: string
): Promise<void> {
  const id = buildHijriMonthDocId(input.hijriYear, input.hijriMonth, input.authorityId);
  const ref = doc(db, 'hijriMonthStarts', id);

  const cleanAuthorityName = clampStr(input.authorityName, BLUEPRINT_LIMITS.hijriAuthorityMax);
  const cleanSourceLabel = clampStr(input.sourceLabel, BLUEPRINT_LIMITS.hijriSourceMax);
  const cleanNotes = clampStr(input.notes, BLUEPRINT_LIMITS.hijriNotesMax);
  const cleanAdj =
    input.adjustmentDays === -1 || input.adjustmentDays === 0 || input.adjustmentDays === 1
      ? input.adjustmentDays
      : undefined;

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        hijriYear: Math.round(input.hijriYear),
        hijriMonth: Math.round(input.hijriMonth),
        startDate: input.startDate,
        status: input.status,
        authorityId: input.authorityId,
        authorityName: cleanAuthorityName,
        sourceLabel: cleanSourceLabel,
        confirmationDate: input.confirmationDate,
        ...(input.expectedLengthDays === 29 || input.expectedLengthDays === 30
          ? { expectedLengthDays: input.expectedLengthDays }
          : { expectedLengthDays: deleteField() }),
        ...(cleanAdj !== undefined
          ? { adjustmentDays: cleanAdj }
          : { adjustmentDays: deleteField() }),
        ...(cleanNotes ? { notes: cleanNotes } : { notes: deleteField() }),
        updatedByUid: adminUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id,
        hijriYear: Math.round(input.hijriYear),
        hijriMonth: Math.round(input.hijriMonth),
        startDate: input.startDate,
        status: input.status,
        authorityId: input.authorityId,
        authorityName: cleanAuthorityName,
        sourceLabel: cleanSourceLabel,
        confirmationDate: input.confirmationDate,
        ...(input.expectedLengthDays === 29 || input.expectedLengthDays === 30
          ? { expectedLengthDays: input.expectedLengthDays }
          : {}),
        ...(cleanAdj !== undefined ? { adjustmentDays: cleanAdj } : {}),
        ...(cleanNotes ? { notes: cleanNotes } : {}),
        updatedByUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `hijriMonthStarts/${id}`);
  }
}

export async function adminDeleteHijriMonthStart(monthId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'hijriMonthStarts', monthId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `hijriMonthStarts/${monthId}`);
  }
}

export async function adminSaveShiaOccasion(
  input: Omit<ShiaOccasionItem, 'updatedByUid' | 'createdAt' | 'updatedAt'>,
  adminUid: string
): Promise<void> {
  const safeId =
    input.id && BLUEPRINT_LIMITS.idPattern.test(input.id)
      ? input.id.slice(0, BLUEPRINT_LIMITS.idMax)
      : sanitizeDocId('occ');
  const ref = doc(db, 'shiaOccasions', safeId);

  const hijriMonth = Math.min(12, Math.max(1, Math.round(input.hijriMonth)));
  const hijriDay = Math.min(30, Math.max(1, Math.round(input.hijriDay)));
  const endDay =
    typeof input.endDay === 'number' &&
    Number.isFinite(input.endDay) &&
    Math.round(input.endDay) >= hijriDay
      ? Math.min(30, Math.round(input.endDay))
      : undefined;
  const cleanTitle = clampStr(input.title, BLUEPRINT_LIMITS.occasionTitleMax) || 'Religious Occasion';
  const cleanTitleHi = clampStr(input.titleHi, BLUEPRINT_LIMITS.occasionTitleMax);
  const cleanTitleUr = clampStr(input.titleUr, BLUEPRINT_LIMITS.occasionTitleMax);
  const cleanDesc =
    clampStr(input.shortDescription, BLUEPRINT_LIMITS.occasionDescMax) || cleanTitle;
  const cleanNote = clampStr(input.historicalNote, BLUEPRINT_LIMITS.occasionNoteMax);
  const isActive = input.isActive !== false;

  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        hijriMonth,
        hijriDay,
        ...(endDay !== undefined ? { endDay } : { endDay: deleteField() }),
        category: input.category,
        title: cleanTitle,
        ...(cleanTitleHi ? { titleHi: cleanTitleHi } : { titleHi: deleteField() }),
        ...(cleanTitleUr ? { titleUr: cleanTitleUr } : { titleUr: deleteField() }),
        shortDescription: cleanDesc,
        historicalNote: cleanNote,
        isActive,
        updatedByUid: adminUid,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        id: safeId,
        hijriMonth,
        hijriDay,
        ...(endDay !== undefined ? { endDay } : {}),
        category: input.category,
        title: cleanTitle,
        ...(cleanTitleHi ? { titleHi: cleanTitleHi } : {}),
        ...(cleanTitleUr ? { titleUr: cleanTitleUr } : {}),
        shortDescription: cleanDesc,
        historicalNote: cleanNote,
        isActive,
        updatedByUid: adminUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `shiaOccasions/${safeId}`);
  }
}

export async function adminDeleteShiaOccasion(
  occasion: ShiaOccasionItem,
  adminUid: string,
  isBuiltInDefault: boolean
): Promise<void> {
  const ref = doc(db, 'shiaOccasions', occasion.id);
  try {
    if (isBuiltInDefault) {
      await adminSaveShiaOccasion(
        {
          ...occasion,
          isActive: false,
        },
        adminUid
      );
    } else {
      await deleteDoc(ref);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `shiaOccasions/${occasion.id}`);
  }
}

// Idempotent Initial Seed + Default Category & Hijri Calendar Anchor Sync
export async function seedInitialFirestoreData(adminUid: string): Promise<void> {
  if (typeof window !== 'undefined') {
    try {
      const lastSync = Number(window.localStorage.getItem(CACHE_KEYS.seedSyncAt) || '0');
      if (Number.isFinite(lastSync) && Date.now() - lastSync < SEED_SYNC_COOLDOWN_MS) {
        return;
      }
    } catch {
      // Ignore storage read errors
    }
  }

  try {
    // Ensure initial Indian Shia Hijri baseline anchors exist if collection is empty
    const hijriSnap = await getDocs(collection(db, 'hijriMonthStarts'));
    if (hijriSnap.empty) {
      const hijriBatch = writeBatch(db);
      for (const anchor of buildInitialIndianHijriSeedRecords(adminUid)) {
        hijriBatch.set(doc(db, 'hijriMonthStarts', anchor.id), {
          ...anchor,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await hijriBatch.commit();
    }

    const catsSnap = await getDocs(collection(db, 'categories'));
    if (!catsSnap.empty) {
      const existingCats = new Map(catsSnap.docs.map((d) => [d.id, d.data() as EventCategory]));
      const syncBatch = writeBatch(db);
      let hasChanges = false;

      const shabCat = existingCats.get('cat_shab_e_dari');
      if (shabCat && shabCat.name === 'Shab-e-Dari') {
        syncBatch.update(doc(db, 'categories', 'cat_shab_e_dari'), {
          name: 'Shabbedari',
          nameHi: 'शब्बेदारी',
          nameUr: 'شبداری',
          updatedAt: serverTimestamp(),
        });
        hasChanges = true;
      }

      const legacyCategoryIdsToRemove = ['cat_namaz', 'cat_fateha', 'cat_sehri', 'cat_iftar', 'cat_iftaar'];
      for (const legacyId of legacyCategoryIdsToRemove) {
        if (existingCats.has(legacyId)) {
          syncBatch.delete(doc(db, 'categories', legacyId));
          hasChanges = true;
        }
      }

      const jashanCat = existingCats.get('cat_jashan');
      if (jashanCat && (jashanCat.name === 'Jashan' || jashanCat.name === 'Jashn')) {
        syncBatch.update(doc(db, 'categories', 'cat_jashan'), {
          name: 'Mehfil',
          nameHi: 'महफ़िल',
          nameUr: 'محفل',
          updatedAt: serverTimestamp(),
        });
        hasChanges = true;
      }

      const intaqalCat = existingCats.get('cat_intaqal');
      if (
        intaqalCat &&
        (intaqalCat.iconName === 'heart' ||
          intaqalCat.name !== 'Inteqal' ||
          intaqalCat.nameHi !== 'इंतिक़ाल' ||
          intaqalCat.nameUr !== 'انتقال')
      ) {
        syncBatch.update(doc(db, 'categories', 'cat_intaqal'), {
          name: 'Inteqal',
          nameHi: 'इंतिक़ाल',
          nameUr: 'انتقال',
          iconName: 'grave',
          updatedAt: serverTimestamp(),
        });
        hasChanges = true;
      }

      for (const cat of INITIAL_CATEGORIES) {
        if (!existingCats.has(cat.id)) {
          syncBatch.set(doc(db, 'categories', cat.id), {
            ...cat,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          hasChanges = true;
        }
      }

      if (hasChanges) {
        await syncBatch.commit();
      }

      if (typeof window !== 'undefined') {
        try {
          window.localStorage.setItem(CACHE_KEYS.seedSyncAt, String(Date.now()));
        } catch {
          // Ignore storage write errors
        }
      }
      return;
    }

    const batch = writeBatch(db);

    for (const city of INITIAL_CITIES) {
      batch.set(doc(db, 'cities', city.id), {
        ...city,
        createdAt: serverTimestamp(),
      });
    }

    for (const cat of INITIAL_CATEGORIES) {
      batch.set(doc(db, 'categories', cat.id), {
        ...cat,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const banner of buildStarterBanners(adminUid)) {
      batch.set(doc(db, 'banners', banner.id), {
        ...banner,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const ev of buildStarterEvents(adminUid)) {
      const { contactNumber: starterContact, ...publicStarterEvent } = ev;
      batch.set(doc(db, 'events', ev.id), {
        ...publicStarterEvent,
        contactVisibility: 'hidden',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (starterContact && starterContact.trim().length >= 6) {
        batch.set(getPrivateContactDocRef('event', ev.id), {
          contactNumber: starterContact.trim(),
          ownerUid: adminUid,
          updatedAt: serverTimestamp(),
        });
      }
    }

    batch.set(doc(db, 'appSettings', 'global'), {
      id: 'global',
      pastEventRetentionDays: 30,
      autoArchivePastEvents: true,
      defaultCity: 'Mumbai',
      eventPublishingFeeInr: 199,
      taxRatePercent: 0,
      listingMode: 'free',
      paidListingPlaceholderPriceInr: 199,
      paidMonthlyPlanPriceInr: 999,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(CACHE_KEYS.seedSyncAt, String(Date.now()));
      } catch {
        // Ignore storage write errors
      }
    }
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      notifyFirestoreQuotaExceeded(err);
      return;
    }
    if (isFirestoreOfflineOrUnavailableError(err)) {
      return;
    }
    handleFirestoreError(err, OperationType.WRITE, 'seed_initial_data');
  }
}

// Non-destructive, idempotent migration of legacy Fateha/Sehri/Iftar events to Esal E Sawab & Ramzan
export async function migrateLegacyEventsToCanonicalCategories(): Promise<number> {
  try {
    const eventsSnap = await getDocs(collection(db, 'events'));
    if (eventsSnap.empty) return 0;

    let migratedCount = 0;
    let currentBatch = writeBatch(db);
    let opsInBatch = 0;

    for (const d of eventsSnap.docs) {
      const raw = d.data() as CommunityEvent;
      const isLegacyTarget =
        isLegacyFatehaCategoryLike(raw.categoryId, raw.categoryName || raw.category) ||
        isLegacySehriCategoryLike(raw.categoryId, raw.categoryName || raw.category) ||
        isLegacyIftarCategoryLike(raw.categoryId, raw.categoryName || raw.category);
      if (!isLegacyTarget) continue;

      const repairPatch = buildLegacyEventRepairPatch(d.id, raw);
      if (Object.keys(repairPatch).length === 0) continue;

      currentBatch.update(doc(db, 'events', d.id), {
        ...repairPatch,
        updatedAt: serverTimestamp(),
      });
      opsInBatch += 1;
      migratedCount += 1;

      if (opsInBatch >= 380) {
        await currentBatch.commit();
        currentBatch = writeBatch(db);
        opsInBatch = 0;
      }
    }

    if (opsInBatch > 0) {
      await currentBatch.commit();
    }
    return migratedCount;
  } catch (err) {
    if (isFirestoreQuotaError(err) || isFirestoreOfflineOrUnavailableError(err)) {
      return 0;
    }
    return 0;
  }
}

// ============================================================================
// Contact Privacy Migration (Legacy Listings -> Hidden) & Sampark Request Inbox
// ============================================================================

export async function migrateLegacyListingsContactPrivacy(): Promise<number> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) return 0;

  try {
    const isAdminUser = await checkIsAdmin(currentUser.uid, currentUser.email);
    if (!isAdminUser) return 0;

    const [eventsSnap, inteqalSnap] = await Promise.all([
      getDocs(collection(db, 'events')),
      getDocs(collection(db, 'inteqalAnnouncements')),
    ]);

    let migratedCount = 0;
    let currentBatch = writeBatch(db);
    let opsInBatch = 0;

    const flushIfNeeded = async () => {
      if (opsInBatch >= 360) {
        await currentBatch.commit();
        currentBatch = writeBatch(db);
        opsInBatch = 0;
      }
    };

    for (const d of eventsSnap.docs) {
      const raw = d.data() as CommunityEvent;
      const rawPhone = typeof raw.contactNumber === 'string' ? raw.contactNumber.trim() : '';
      const hasShowLegacy = Object.prototype.hasOwnProperty.call(raw, 'showContactPublicly');
      const needsUpdate = !raw.contactVisibility || rawPhone.length > 0 || hasShowLegacy;
      if (!needsUpdate) continue;

      if (rawPhone.length >= 6) {
        currentBatch.set(getPrivateContactDocRef('event', d.id), {
          contactNumber: rawPhone.slice(0, BLUEPRINT_LIMITS.contactMax),
          ownerUid: raw.organizerId || raw.createdBy || raw.userId || currentUser.uid,
          updatedAt: serverTimestamp(),
        });
        opsInBatch += 1;
        primePrivateContactCache('event', d.id, rawPhone);
      }

      const eventPatch: Record<string, unknown> = {
        contactVisibility: normalizeContactVisibility(raw),
        updatedAt: serverTimestamp(),
      };
      if (Object.prototype.hasOwnProperty.call(raw, 'contactNumber')) {
        eventPatch.contactNumber = deleteField();
      }
      if (hasShowLegacy) {
        eventPatch.showContactPublicly = deleteField();
      }
      currentBatch.update(doc(db, 'events', d.id), eventPatch);
      opsInBatch += 1;
      migratedCount += 1;
      await flushIfNeeded();
    }

    for (const d of inteqalSnap.docs) {
      const raw = d.data() as InteqalAnnouncement;
      const rawPhone = typeof raw.applicantContact === 'string' ? raw.applicantContact.trim() : '';
      const hasShowLegacy = Object.prototype.hasOwnProperty.call(raw, 'showContactPublicly');
      const needsUpdate = !raw.contactVisibility || rawPhone.length > 0 || hasShowLegacy;
      if (!needsUpdate) continue;

      if (rawPhone.length >= 6) {
        currentBatch.set(getPrivateContactDocRef('inteqal', d.id), {
          contactNumber: rawPhone.slice(0, BLUEPRINT_LIMITS.contactMax),
          ownerUid: raw.submittedByUid || currentUser.uid,
          updatedAt: serverTimestamp(),
        });
        opsInBatch += 1;
        primePrivateContactCache('inteqal', d.id, rawPhone);
      }

      const inteqalPatch: Record<string, unknown> = {
        contactVisibility: normalizeContactVisibility(raw),
        updatedAt: serverTimestamp(),
      };
      if (Object.prototype.hasOwnProperty.call(raw, 'applicantContact')) {
        inteqalPatch.applicantContact = deleteField();
      }
      if (hasShowLegacy) {
        inteqalPatch.showContactPublicly = deleteField();
      }
      currentBatch.update(doc(db, 'inteqalAnnouncements', d.id), inteqalPatch);
      opsInBatch += 1;
      migratedCount += 1;
      await flushIfNeeded();
    }

    if (opsInBatch > 0) {
      await currentBatch.commit();
    }
    return migratedCount;
  } catch {
    return 0;
  }
}

export async function migrateOwnLegacyContactPrivacy(
  uid: string,
  eventsList: CommunityEvent[],
  inteqalList: InteqalAnnouncement[]
): Promise<{ migratedCount: number; hasExistingListings: boolean }> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser) || currentUser.uid !== uid) {
    return { migratedCount: 0, hasExistingListings: false };
  }

  const ownedEvents = eventsList.filter(
    (ev) => ev.organizerId === uid || ev.userId === uid || ev.createdBy === uid
  );
  const ownedInteqal = inteqalList.filter((item) => item.submittedByUid === uid);
  const hasExistingListings = ownedEvents.length > 0 || ownedInteqal.length > 0;
  if (!hasExistingListings) {
    return { migratedCount: 0, hasExistingListings: false };
  }

  let migratedCount = 0;
  const batch = writeBatch(db);
  let ops = 0;

  for (const ev of ownedEvents) {
    const rawPhone = typeof ev.contactNumber === 'string' ? ev.contactNumber.trim() : '';
    const hasShowLegacy = typeof ev.showContactPublicly === 'boolean';
    const needsUpdate = !ev.contactVisibility || rawPhone.length > 0 || hasShowLegacy;
    if (!needsUpdate) continue;

    if (rawPhone.length >= 6) {
      batch.set(getPrivateContactDocRef('event', ev.id), {
        contactNumber: rawPhone.slice(0, BLUEPRINT_LIMITS.contactMax),
        ownerUid: ev.organizerId || uid,
        updatedAt: serverTimestamp(),
      });
      ops += 1;
      primePrivateContactCache('event', ev.id, rawPhone);
    }

    const patch: Record<string, unknown> = {
      contactVisibility: normalizeContactVisibility(ev),
      updatedAt: serverTimestamp(),
    };
    if (rawPhone.length > 0 || ev.contactNumber !== undefined) {
      patch.contactNumber = deleteField();
    }
    if (hasShowLegacy) {
      patch.showContactPublicly = deleteField();
    }
    batch.update(doc(db, 'events', ev.id), patch);
    ops += 1;
    migratedCount += 1;
    if (ops >= 300) break;
  }

  for (const item of ownedInteqal) {
    if (ops >= 300) break;
    const rawPhone = typeof item.applicantContact === 'string' ? item.applicantContact.trim() : '';
    const hasShowLegacy = typeof item.showContactPublicly === 'boolean';
    const needsUpdate = !item.contactVisibility || rawPhone.length > 0 || hasShowLegacy;
    if (!needsUpdate) continue;

    if (rawPhone.length >= 6) {
      batch.set(getPrivateContactDocRef('inteqal', item.id), {
        contactNumber: rawPhone.slice(0, BLUEPRINT_LIMITS.contactMax),
        ownerUid: item.submittedByUid || uid,
        updatedAt: serverTimestamp(),
      });
      ops += 1;
      primePrivateContactCache('inteqal', item.id, rawPhone);
    }

    const patch: Record<string, unknown> = {
      contactVisibility: normalizeContactVisibility(item),
      updatedAt: serverTimestamp(),
    };
    if (rawPhone.length > 0 || item.applicantContact !== undefined) {
      patch.applicantContact = deleteField();
    }
    if (hasShowLegacy) {
      patch.showContactPublicly = deleteField();
    }
    batch.update(doc(db, 'inteqalAnnouncements', item.id), patch);
    ops += 1;
    migratedCount += 1;
  }

  if (ops > 0) {
    try {
      await batch.commit();
      setContactPrivacyNoticePending(uid);
    } catch {
      // Non-blocking owner migration best effort
    }
  } else if (hasExistingListings) {
    // Also surface notice once for existing organizers whose listings are on hidden default
    setContactPrivacyNoticePending(uid);
  }

  return { migratedCount, hasExistingListings };
}

export async function sendContactRequest(input: {
  targetType: 'event' | 'inteqal';
  targetId: string;
  targetTitle: string;
  targetCity?: string;
  organizerUid: string;
  organizerName?: string;
  requesterName: string;
  message: string;
}): Promise<string> {
  const msg = getTranslations('en').commonMisc;
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error(msg.contactReqSignIn);
  }
  if (!input.organizerUid || input.organizerUid === currentUser.uid) {
    throw new Error(msg.contactReqOwnListing);
  }

  const cleanRequesterName = clampStr(input.requesterName, 120);
  const cleanMessage = clampStr(input.message, 400);
  const cleanTitle = clampStr(input.targetTitle, 160) || 'Community Listing';
  const cleanCity = clampStr(input.targetCity, 80);
  const cleanOrgName = clampStr(input.organizerName, 120);

  if (cleanRequesterName.length < 1) {
    throw new Error(msg.contactReqNameRequired);
  }
  if (cleanMessage.length < 2) {
    throw new Error(msg.contactReqMsgRequired);
  }

  const reqId = sanitizeDocId('crq');
  const notifId = sanitizeDocId('notif');
  const reqRef = doc(db, 'contactRequests', reqId);
  const notifRef = doc(db, 'notifications', notifId);

  try {
    const batch = writeBatch(db);
    batch.set(reqRef, {
      id: reqId,
      targetType: input.targetType,
      targetId: input.targetId,
      targetTitle: cleanTitle,
      ...(cleanCity ? { targetCity: cleanCity } : {}),
      organizerUid: input.organizerUid,
      ...(cleanOrgName ? { organizerName: cleanOrgName } : {}),
      requesterUid: currentUser.uid,
      requesterName: cleanRequesterName,
      message: cleanMessage,
      status: 'pending',
      contactShared: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    // Zero phone number in notification payload
    batch.set(notifRef, {
      id: notifId,
      type: 'contact_request',
      title: `${msg.contactReqNotifTitlePrefix}: ${cleanTitle}`.slice(0, BLUEPRINT_LIMITS.notifTitleMax),
      message: `${cleanRequesterName}: ${cleanMessage}`.slice(0, BLUEPRINT_LIMITS.notifMessageMax),
      ...(input.targetType === 'event' ? { eventId: input.targetId } : {}),
      city: cleanCity || 'Mumbai',
      targetUid: input.organizerUid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
    return reqId;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `contactRequests/${reqId}`);
  }
}

export async function replyToContactRequest(input: {
  requestId: string;
  action: ContactRequestAction;
  replyMessage?: string;
  legacyListingContact?: string;
}): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error('Please sign in before replying to contact requests.');
  }

  const msg = getTranslations('en').commonMisc;
  const reqRef = doc(db, 'contactRequests', input.requestId);
  try {
    const reqSnap = await getDoc(reqRef);
    if (!reqSnap.exists()) {
      throw new Error('Contact request not found.');
    }
    const reqData = reqSnap.data() as ContactRequestRecord;
    const isAdminUser = await checkIsAdmin(currentUser.uid, currentUser.email);
    if (!isAdminUser && reqData.organizerUid !== currentUser.uid) {
      throw new Error('Only the organizer or Admin can reply to this request.');
    }

    let numberToShare: string | undefined;
    if (input.action === 'reply_share') {
      const privatePhone = await fetchListingPrivateContact(
        reqData.targetType,
        reqData.targetId,
        {
          forceRefresh: true,
          legacyFallback: input.legacyListingContact,
        }
      );
      if (!privatePhone || privatePhone.length < 6) {
        throw new Error(msg.contactReqMissingNumber);
      }
      numberToShare = clampStr(privatePhone, 24);
    }

    const cleanReply = clampStr(
      input.replyMessage ||
        (input.action === 'reply_share'
          ? msg.contactReplySharedDefault
          : input.action === 'decline'
          ? msg.contactReplyDeclinedDefault
          : msg.contactReplyAckDefault),
      400
    );

    const notifId = sanitizeDocId('notif');
    const notifRef = doc(db, 'notifications', notifId);
    const batch = writeBatch(db);
    batch.update(reqRef, {
      status: input.action === 'decline' ? 'declined' : 'replied',
      contactShared: input.action === 'reply_share',
      ...(cleanReply ? { replyMessage: cleanReply } : {}),
      ...(numberToShare ? { sharedContactNumber: numberToShare } : {}),
      repliedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    // NEVER put phone number in notification payload
    batch.set(notifRef, {
      id: notifId,
      type: 'contact_request',
      title: `${msg.contactReplyNotifTitlePrefix}: ${reqData.targetTitle}`.slice(0, BLUEPRINT_LIMITS.notifTitleMax),
      message: (
        input.action === 'reply_share'
          ? msg.contactReplySharedNotifBody
          : cleanReply || msg.contactReplyGenericNotifBody
      ).slice(0, BLUEPRINT_LIMITS.notifMessageMax),
      ...(reqData.targetType === 'event' ? { eventId: reqData.targetId } : {}),
      city: reqData.targetCity || 'Mumbai',
      targetUid: reqData.requesterUid,
      createdAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (err) {
    if (
      err instanceof Error &&
      err.message === msg.contactReqMissingNumber
    ) {
      throw err;
    }
    handleFirestoreError(err, OperationType.UPDATE, `contactRequests/${input.requestId}`);
  }
}

export function subscribeIncomingContactRequests(
  organizerUid: string,
  onData: (items: ContactRequestRecord[]) => void,
  maxLimit = 100
): Unsubscribe {
  const q = query(
    collection(db, 'contactRequests'),
    where('organizerUid', '==', organizerUid),
    limit(maxLimit)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ ...d.data(), id: d.id } as ContactRequestRecord))
        .sort((a, b) => {
          const ams =
            a.createdAt && typeof (a.createdAt as { toMillis?: () => number }).toMillis === 'function'
              ? (a.createdAt as { toMillis: () => number }).toMillis()
              : 0;
          const bms =
            b.createdAt && typeof (b.createdAt as { toMillis?: () => number }).toMillis === 'function'
              ? (b.createdAt as { toMillis: () => number }).toMillis()
              : 0;
          return bms - ams;
        });
      onData(list);
    },
    (err) => {
      if (isFirestoreQuotaError(err)) {
        notifyFirestoreQuotaExceeded(err);
        onData([]);
        return;
      }
      if (isFirestoreOfflineOrUnavailableError(err)) {
        onData([]);
        return;
      }
      handleFirestoreError(err, OperationType.LIST, 'contactRequests/incoming');
    }
  );
}

export function subscribeOutgoingContactRequests(
  requesterUid: string,
  onData: (items: ContactRequestRecord[]) => void,
  maxLimit = 100
): Unsubscribe {
  const q = query(
    collection(db, 'contactRequests'),
    where('requesterUid', '==', requesterUid),
    limit(maxLimit)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ ...d.data(), id: d.id } as ContactRequestRecord))
        .sort((a, b) => {
          const ams =
            a.createdAt && typeof (a.createdAt as { toMillis?: () => number }).toMillis === 'function'
              ? (a.createdAt as { toMillis: () => number }).toMillis()
              : 0;
          const bms =
            b.createdAt && typeof (b.createdAt as { toMillis?: () => number }).toMillis === 'function'
              ? (b.createdAt as { toMillis: () => number }).toMillis()
              : 0;
          return bms - ams;
        });
      onData(list);
    },
    (err) => {
      if (isFirestoreQuotaError(err)) {
        notifyFirestoreQuotaExceeded(err);
        onData([]);
        return;
      }
      if (isFirestoreOfflineOrUnavailableError(err)) {
        onData([]);
        return;
      }
      handleFirestoreError(err, OperationType.LIST, 'contactRequests/outgoing');
    }
  );
}


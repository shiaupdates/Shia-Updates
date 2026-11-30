import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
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
import {
  auth,
  db,
  handleFirestoreError,
  isFirebaseUserVerified,
  isFirestoreOfflineOrUnavailableError,
  isFirestoreQuotaError,
  notifyFirestoreQuotaExceeded,
  OperationType,
} from '../firebase';
import {
  BLUEPRINT_LIMITS,
  type AdminCmsPageRecord,
  type AdminRoleRecord,
  type AppSettings,
  type AttendanceStatus,
  type CalendarCacheMeta,
  type CityItem,
  type CommunityEvent,
  type CommunityNotification,
  type DonationRecord,
  type EventAttendance,
  type EventCategory,
  type EventSubcategory,
  type HijriMonthStartRecord,
  type InteqalAnnouncement,
  type ModerationActionType,
  type ModerationHistoryEntry,
  type PromotionalBanner,
  type UserPrivateInfo,
  type UserProfile,
  type UserRole,
} from '../types';
import { INITIAL_CMS_PAGES } from '../data/adminSeedData';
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
  loadCachedHijriMonthStarts,
  saveCachedHijriMonthStarts,
} from '../utils/indianShiaHijri';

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
  inteqal: 'shia_updates_cache_inteqal_v1',
  settings: 'shia_updates_cache_settings_v1',
  seedSyncAt: 'shia_updates_seed_sync_v3_at',
} as const;

const SEED_SYNC_COOLDOWN_MS = 12 * 60 * 60 * 1000;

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

function saveCachedJson<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    try {
      window.localStorage.setItem(key, JSON.stringify(stripOversizedDataUris(value)));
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
  if (Array.isArray(cached) && cached.length > 0) {
    onData(isAdmin ? cached : cached.filter((cat) => cat.isActive));
  }

  const q = isAdmin
    ? query(collection(db, path))
    : query(collection(db, path), where('isActive', '==', true));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => {
          let cat = d.data() as EventCategory;
          if (cat.id === 'cat_intaqal' && cat.iconName === 'heart') {
            cat = { ...cat, iconName: 'grave' };
          }
          if (cat.id === 'cat_jashan' && (cat.name === 'Jashan' || cat.name === 'Jashn')) {
            cat = { ...cat, name: 'Mehfil', nameHi: 'महफ़िल', nameUr: 'محفل' };
          }
          if (Array.isArray(cat.subcategories)) {
            return { ...cat, subcategories: resolveCategorySubcategories(cat) };
          }
          const defaults = getDefaultSubcategoriesForCategory(cat.id, cat.name);
          return defaults.length > 0 ? { ...cat, subcategories: defaults } : cat;
        })
        .filter((cat) => cat.id !== 'cat_namaz' && cat.name.trim().toLowerCase() !== 'namaz')
        .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
      saveCachedJson(CACHE_KEYS.categories, items);
      onData(items);
    },
    (err) =>
      handleReadSubscriptionError(err, OperationType.LIST, path, () => {
        const fallback = loadCachedJson<EventCategory[]>(CACHE_KEYS.categories);
        if (Array.isArray(fallback) && fallback.length > 0) {
          onData(isAdmin ? fallback : fallback.filter((cat) => cat.isActive));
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
  if (Array.isArray(cached) && cached.length > 0) {
    onData(isAdmin ? cached : cached.filter((city) => city.isActive !== false));
  }

  const q = isAdmin
    ? query(collection(db, path))
    : query(collection(db, path), where('isActive', '==', true));

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as CityItem)
        .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
      saveCachedJson(CACHE_KEYS.cities, items);
      onData(items);
    },
    (err) =>
      handleReadSubscriptionError(err, OperationType.LIST, path, () => {
        const fallback = loadCachedJson<CityItem[]>(CACHE_KEYS.cities);
        if (Array.isArray(fallback) && fallback.length > 0) {
          onData(isAdmin ? fallback : fallback.filter((city) => city.isActive !== false));
        }
      })
  );
}

// Subscribe to Published/Completed Approved Events
function normalizeEventDoc(ev: CommunityEvent): CommunityEvent {
  const safeCity = typeof ev.city === 'string' ? ev.city : '';
  if (ev.categoryId === 'cat_jashan' && (ev.categoryName === 'Jashan' || ev.categoryName === 'Jashn')) {
    return { ...ev, city: safeCity, categoryName: 'Mehfil' };
  }
  return ev.city === safeCity ? ev : { ...ev, city: safeCity };
}

function isNonNamazEvent(ev: CommunityEvent): boolean {
  return ev.categoryId !== 'cat_namaz' && ev.categoryName.trim().toLowerCase() !== 'namaz';
}

export function subscribePublicEvents(onData: (items: CommunityEvent[]) => void): Unsubscribe {
  const path = 'events';
  const cached = loadCachedJson<CommunityEvent[]>(CACHE_KEYS.events);
  if (Array.isArray(cached) && cached.length > 0) {
    onData(cached.map(normalizeEventDoc).filter(isNonNamazEvent));
  }

  const q = query(
    collection(db, path),
    where('status', 'in', ['published', 'completed']),
    where('moderationStatus', '==', 'approved')
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => normalizeEventDoc(d.data() as CommunityEvent))
        .filter(isNonNamazEvent)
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
            ? fallback.map(normalizeEventDoc).filter(isNonNamazEvent)
            : []
        );
      })
  );
}

export async function fetchEventById(eventId: string): Promise<CommunityEvent | null> {
  if (!eventId) return null;
  try {
    const snap = await getDoc(doc(db, 'events', eventId));
    if (!snap.exists()) return null;
    const ev = normalizeEventDoc(snap.data() as CommunityEvent);
    return isNonNamazEvent(ev) ? ev : null;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      notifyFirestoreQuotaExceeded(err);
    }
    const cached = loadCachedJson<CommunityEvent[]>(CACHE_KEYS.events);
    if (Array.isArray(cached)) {
      const hit = cached.find((e) => e.id === eventId);
      if (hit) return normalizeEventDoc(hit);
    }
    return null;
  }
}

export async function fetchInteqalById(announcementId: string): Promise<InteqalAnnouncement | null> {
  if (!announcementId) return null;
  try {
    const snap = await getDoc(doc(db, 'inteqalAnnouncements', announcementId));
    return snap.exists() ? (snap.data() as InteqalAnnouncement) : null;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      notifyFirestoreQuotaExceeded(err);
    }
    const cached = loadCachedJson<InteqalAnnouncement[]>(CACHE_KEYS.inteqal);
    if (Array.isArray(cached)) {
      const hit = cached.find((item) => item.id === announcementId);
      if (hit && isInteqalPubliclyActive(hit)) return hit;
    }
    return null;
  }
}

export async function fetchBannerById(bannerId: string): Promise<PromotionalBanner | null> {
  if (!bannerId) return null;
  try {
    const snap = await getDoc(doc(db, 'banners', bannerId));
    return snap.exists() ? (snap.data() as PromotionalBanner) : null;
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      notifyFirestoreQuotaExceeded(err);
    }
    const cached = loadCachedJson<PromotionalBanner[]>(CACHE_KEYS.banners);
    if (Array.isArray(cached)) {
      return cached.find((b) => b.id === bannerId) || null;
    }
    return null;
  }
}

// Subscribe to Organizer's Own Events (includes drafts, cancelled, pending)
export function subscribeOrganizerEvents(
  uid: string,
  onData: (items: CommunityEvent[]) => void
): Unsubscribe {
  const path = 'events';
  const q = query(collection(db, path), where('organizerId', '==', uid));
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
export function subscribeAllEventsAdmin(onData: (items: CommunityEvent[]) => void): Unsubscribe {
  const path = 'events';
  return onSnapshot(
    query(collection(db, path)),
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

// Subscribe to User's Own Attendance
export function subscribeUserAttendance(
  uid: string,
  onData: (items: Record<string, EventAttendance>) => void
): Unsubscribe {
  const path = 'attendance';
  const q = query(collection(db, path), where('userId', '==', uid));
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

// Subscribe to Active Banners
export function subscribeActiveBanners(onData: (items: PromotionalBanner[]) => void): Unsubscribe {
  const path = 'banners';
  const cached = loadCachedJson<PromotionalBanner[]>(CACHE_KEYS.banners);
  if (Array.isArray(cached) && cached.length > 0) {
    onData(cached);
  }

  const q = query(collection(db, path), where('status', '==', 'active'));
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

// Subscribe to User's Submitted Banners
export function subscribeUserBanners(
  uid: string,
  onData: (items: PromotionalBanner[]) => void
): Unsubscribe {
  const path = 'banners';
  const q = query(collection(db, path), where('submittedByUid', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as PromotionalBanner));
    },
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to ALL Banners (Admin only)
export function subscribeAllBannersAdmin(onData: (items: PromotionalBanner[]) => void): Unsubscribe {
  const path = 'banners';
  return onSnapshot(
    query(collection(db, path)),
    (snap) => onData(snap.docs.map((d) => d.data() as PromotionalBanner)),
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to User Notifications
export function subscribeNotifications(
  uid: string,
  onData: (items: CommunityNotification[]) => void
): Unsubscribe {
  const path = 'notifications';
  const q = query(collection(db, path), where('targetUid', 'in', ['all', uid]));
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
  onData: (readIds: Set<string>) => void
): Unsubscribe {
  const path = `users/${uid}/readNotifications`;
  return onSnapshot(
    collection(db, path),
    (snap) => {
      onData(new Set(snap.docs.map((d) => d.id)));
    },
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to User Donations
export function subscribeUserDonations(
  uid: string,
  onData: (items: DonationRecord[]) => void
): Unsubscribe {
  const path = 'donations';
  const q = query(collection(db, path), where('donorUid', '==', uid));
  return onSnapshot(
    q,
    (snap) => onData(snap.docs.map((d) => d.data() as DonationRecord)),
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to ALL Donations (Admin only)
export function subscribeAllDonationsAdmin(onData: (items: DonationRecord[]) => void): Unsubscribe {
  const path = 'donations';
  return onSnapshot(
    query(collection(db, path)),
    (snap) => onData(snap.docs.map((d) => d.data() as DonationRecord)),
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to ALL Users (Admin/Owner only)
export function subscribeAllUsersAdmin(onData: (items: UserProfile[]) => void): Unsubscribe {
  const path = 'users';
  return onSnapshot(
    query(collection(db, path)),
    (snap) => onData(snap.docs.map((d) => d.data() as UserProfile)),
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to Active Admin Role Grants (Admin/Owner only)
export function subscribeAdminsList(onData: (items: AdminRoleRecord[]) => void): Unsubscribe {
  const path = 'admins';
  return onSnapshot(
    query(collection(db, path)),
    (snap) => onData(snap.docs.map((d) => d.data() as AdminRoleRecord)),
    (err) => handleReadSubscriptionError(err, OperationType.LIST, path)
  );
}

// Subscribe to Global App Settings
export function subscribeAppSettings(onData: (settings: AppSettings | null) => void): Unsubscribe {
  const path = 'appSettings/global';
  const cached = loadCachedJson<AppSettings>(CACHE_KEYS.settings);
  if (cached) {
    onData(cached);
  }

  return onSnapshot(
    doc(db, 'appSettings', 'global'),
    (snap) => {
      const next = snap.exists() ? (snap.data() as AppSettings) : null;
      if (next) {
        saveCachedJson(CACHE_KEYS.settings, next);
      }
      onData(next);
    },
    (err) =>
      handleReadSubscriptionError(err, OperationType.GET, path, () => {
        const fallback = loadCachedJson<AppSettings>(CACHE_KEYS.settings);
        if (fallback) onData(fallback);
      })
  );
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

  return onSnapshot(
    query(collection(db, path)),
    (snap) => {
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
    },
    (err) => {
      handleReadSubscriptionError(err, OperationType.LIST, path, () => {
        const latestCached = loadCachedHijriMonthStarts();
        onData(latestCached.records, {
          isOfflineFallback: true,
          lastSyncedAt: latestCached.lastSyncedAt,
          source: latestCached.records.length > 0 ? 'cache' : 'baseline',
        });
      });
    }
  );
}

// Subscribe to Published Live Inteqal Announcements (Nationwide, auto-excludes items past funeral + 24h IST)
export function subscribePublishedInteqalAnnouncements(
  onData: (items: InteqalAnnouncement[]) => void
): Unsubscribe {
  const path = 'inteqalAnnouncements';
  const q = query(collection(db, path), where('status', '==', 'published'));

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
  onData: (items: InteqalAnnouncement[]) => void
): Unsubscribe {
  const path = 'inteqalAnnouncements';
  const q = query(collection(db, path), where('submittedByUid', '==', uid));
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
              void updateDoc(doc(db, 'inteqalAnnouncements', item.id), {
                status: 'expired',
                expiresAt: Timestamp.fromMillis(expiryMs),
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
  onData: (items: InteqalAnnouncement[]) => void
): Unsubscribe {
  const path = 'inteqalAnnouncements';
  return onSnapshot(
    query(collection(db, path)),
    (snap) => {
      const items = snap.docs
        .map((d) => d.data() as InteqalAnnouncement)
        .sort((a, b) => (b.burialDate || '').localeCompare(a.burialDate || ''));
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
  onData: (items: ModerationHistoryEntry[]) => void
): Unsubscribe {
  const path = 'moderationHistory';
  return onSnapshot(
    query(collection(db, path)),
    (snap) => {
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

export async function checkUserAccessRole(
  uid: string,
  email: string | null | undefined
): Promise<{ isOwner: boolean; isAdmin: boolean; effectiveRole: UserRole }> {
  if (isPlatformOwnerEmail(email)) {
    return { isOwner: true, isAdmin: true, effectiveRole: 'owner' };
  }
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    const hasAdminDoc = snap.exists();
    return {
      isOwner: false,
      isAdmin: hasAdminDoc,
      effectiveRole: hasAdminDoc ? 'admin' : 'member',
    };
  } catch (err) {
    if (isFirestoreQuotaError(err)) {
      notifyFirestoreQuotaExceeded(err);
      return { isOwner: false, isAdmin: false, effectiveRole: 'member' };
    }
    if (isFirestoreOfflineOrUnavailableError(err)) {
      return { isOwner: false, isAdmin: false, effectiveRole: 'member' };
    }
    handleFirestoreError(err, OperationType.GET, path);
  }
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
  try {
    const profileSnap = await getDoc(doc(db, 'users', uid));
    const privateSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    const profile = profileSnap.exists() ? (profileSnap.data() as UserProfile) : null;
    const privateInfo = privateSnap.exists() ? (privateSnap.data() as UserPrivateInfo) : null;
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
  }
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

  if (rec.categoryId === 'cat_fateha') {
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
    profileInput.preferredLanguage === 'hi' || profileInput.preferredLanguage === 'ur'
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
  newStatus: AttendanceStatus
): Promise<void> {
  const attendanceId = `${eventId}_${userId}`;
  const eventRef = doc(db, 'events', eventId);
  const attendanceRef = doc(db, 'attendance', attendanceId);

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
        const prev = (attSnap.data() as EventAttendance).status;
        if (prev === newStatus) return; // Idempotent no-op
        if (prev === 'yes') yes = Math.max(0, yes - 1);
        if (prev === 'no') no = Math.max(0, no - 1);
        if (prev === 'maybe') maybe = Math.max(0, maybe - 1);

        if (newStatus === 'yes') yes += 1;
        if (newStatus === 'no') no += 1;
        if (newStatus === 'maybe') maybe += 1;

        tx.update(attendanceRef, {
          status: newStatus,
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

  const cleanDeceasedPhoto = sanitizeEventImageUrl(
    eventInput.deceasedPhoto,
    BLUEPRINT_LIMITS.deceasedPhotoMax,
    'Deceased person photograph'
  );
  const cleanPosterUrl = sanitizeEventImageUrl(
    eventInput.posterUrl,
    BLUEPRINT_LIMITS.eventPosterMax,
    'Event image'
  );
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

  const isFatehaCategoryId = isFatehaCategoryLike(eventInput.categoryId, eventInput.categoryName);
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
  const cleanCategoryName = clampStr(eventInput.categoryName, BLUEPRINT_LIMITS.subcategoryMax);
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

  const commonMutableFields = {
    title: cleanTitle,
    ...(cleanFatherName ? { fatherName: cleanFatherName } : {}),
    ...(cleanDeceasedPhoto ? { deceasedPhoto: cleanDeceasedPhoto } : {}),
    ...(cleanDeceasedGender ? { deceasedGender: cleanDeceasedGender } : {}),
    ...(cleanDeceasedName ? { deceasedName: cleanDeceasedName } : {}),
    ...(cleanDeceasedFatherName ? { deceasedFatherName: cleanDeceasedFatherName } : {}),
    categoryId: eventInput.categoryId,
    categoryName: cleanCategoryName,
    ...(eventInput.subcategory
      ? { subcategory: clampStr(eventInput.subcategory, BLUEPRINT_LIMITS.subcategoryMax) }
      : {}),
    description: cleanDescription,
    ...(cleanPosterUrl ? { posterUrl: cleanPosterUrl } : {}),
    audienceType: eventInput.audienceType,
    eventDate: cleanEventDate,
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
    ...(eventInput.preacherName
      ? { preacherName: clampStr(eventInput.preacherName, BLUEPRINT_LIMITS.preacherMax) }
      : {}),
    ...(cleanMadhkhwan.length > 0 ? { madhkhwanNames: cleanMadhkhwan } : {}),
    ...(cleanNauhakhwan.length > 0 ? { nauhakhwanNames: cleanNauhakhwan } : {}),
    ...(cleanAnjumanGroups.length > 0 ? { anjumanGroups: cleanAnjumanGroups } : {}),
    ...(cleanOrganizerName ? { organizerName: cleanOrganizerName } : {}),
    contactNumber: cleanContactNumber,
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
    ...(!isFatehaCategoryId && eventInput.parkingAvailability
      ? { parkingAvailability: eventInput.parkingAvailability }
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
    if (eventInput.paymentStatus === 'exempt' && isAdminUser) {
      return {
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

  try {
    if (isNew) {
      await setDoc(ref, {
        id,
        createdBy: currentUser.uid,
        organizerId: currentUser.uid,
        ...commonMutableFields,
        ...newPaymentPayload,
        status: eventInput.status,
        moderationStatus: 'approved',
        yesCount: 0,
        noCount: 0,
        maybeCount: 0,
        totalResponses: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      if (eventInput.status === 'published') {
        try {
          const notifCity = cleanCity || 'Mumbai';
          const placeSuffix = cleanVenueName
            ? ` at ${cleanVenueName}`
            : cleanCity
            ? ` in ${cleanCity}`
            : '';
          await publishCityNotification({
            targetUid: 'all',
            city: notifCity,
            title: cleanCity
              ? `New Event in ${cleanCity}: ${commonMutableFields.title}`
              : `New Event: ${commonMutableFields.title}`,
            message: `${commonMutableFields.categoryName}${commonMutableFields.subcategory ? ` (${commonMutableFields.subcategory})` : ''} on ${commonMutableFields.expiredDate || commonMutableFields.eventDate}${placeSuffix}. Confirm your attendance.`,
            type: 'new_event',
            eventId: id,
          });
        } catch {
          // Non-blocking notification failure should not fail saved event
        }
      }
    } else {
      const shouldUpdateStatus = Boolean(
        existingEventDoc &&
          eventInput.status !== existingEventDoc.status &&
          (isAdminUser ||
            eventInput.status === 'draft' ||
            (eventInput.status === 'published' &&
              (existingEventDoc.status === 'draft' ||
                existingEventDoc.paymentStatus === 'paid' ||
                existingEventDoc.paymentStatus === 'exempt')))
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
      }

      const deleteIfPresent = (field: keyof CommunityEvent): Record<string, unknown> =>
        existingEventDoc && Object.prototype.hasOwnProperty.call(existingEventDoc, field)
          ? { [field]: deleteField() }
          : {};

      await updateDoc(ref, {
        ...legacyRepairFields,
        ...commonMutableFields,
        ...(shouldUpdateStatus ? { status: eventInput.status } : {}),
        ...(!shouldPreserveExistingPayment ? newPaymentPayload : {}),
        ...(hasNewPublishPayment ? deleteIfPresent('paymentFailureReason') : {}),
        ...(cleanFatherName ? {} : deleteIfPresent('fatherName')),
        ...(cleanDeceasedPhoto ? {} : deleteIfPresent('deceasedPhoto')),
        ...(cleanDeceasedGender ? {} : deleteIfPresent('deceasedGender')),
        ...(cleanDeceasedName ? {} : deleteIfPresent('deceasedName')),
        ...(cleanDeceasedFatherName ? {} : deleteIfPresent('deceasedFatherName')),
        ...(eventInput.subcategory ? {} : deleteIfPresent('subcategory')),
        ...(cleanPosterUrl ? {} : deleteIfPresent('posterUrl')),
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
        ...(cleanCity ? {} : deleteIfPresent('city')),
        ...(cleanVenueName ? {} : deleteIfPresent('venueName')),
        ...(eventInput.address ? {} : deleteIfPresent('address')),
        ...(eventInput.mapQuery ? {} : deleteIfPresent('mapQuery')),
        ...(resolvedLat !== undefined ? {} : deleteIfPresent('latitude')),
        ...(resolvedLng !== undefined ? {} : deleteIfPresent('longitude')),
        ...(eventInput.foodAvailable && eventInput.foodDetails ? {} : deleteIfPresent('foodDetails')),
        ...(!isFatehaCategoryId && eventInput.parkingAvailability ? {} : deleteIfPresent('parkingAvailability')),
        ...(eventInput.additionalInfo ? {} : deleteIfPresent('additionalInfo')),
        updatedAt: serverTimestamp(),
      });
      if (existingEventDoc?.status === 'draft' && eventInput.status === 'cancelled') {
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

// Submit Business Advertisement Request
export async function submitBusinessAdRequest(
  input: Omit<PromotionalBanner, 'id' | 'status' | 'clicks' | 'createdAt' | 'updatedAt'>,
  isAdminImmediate = false
): Promise<string> {
  const id = sanitizeDocId('ad');
  const safeLinkUrl = input.linkUrl ? sanitizeExternalBannerUrl(input.linkUrl) : null;
  try {
    await setDoc(doc(db, 'banners', id), {
      id,
      title: clampStr(input.title, 120),
      ...(input.subtitle ? { subtitle: clampStr(input.subtitle, 220) } : {}),
      type: input.type,
      ...(input.businessName ? { businessName: clampStr(input.businessName, 120) } : {}),
      ...(input.businessCategory ? { businessCategory: clampStr(input.businessCategory, 80) } : {}),
      ...(input.contactDetails ? { contactDetails: clampStr(input.contactDetails, 160) } : {}),
      imageUrl: clampStr(input.imageUrl, BLUEPRINT_LIMITS.bannerImageMax),
      ...(safeLinkUrl ? { linkUrl: clampStr(safeLinkUrl, 400) } : {}),
      city: clampStr(input.city, 80),
      startDate: input.startDate,
      endDate: input.endDate,
      ...(input.durationDays ? { durationDays: input.durationDays } : {}),
      placement: input.placement,
      status: isAdminImmediate ? 'active' : 'pending',
      submittedByUid: input.submittedByUid,
      clicks: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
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

// Submit & Publish Paid Inteqal Announcement
export async function submitInteqalAnnouncement(
  input: Omit<
    InteqalAnnouncement,
    'id' | 'paymentReference' | 'paymentStatus' | 'status' | 'expiresAt' | 'createdAt' | 'updatedAt'
  >
): Promise<InteqalAnnouncement> {
  const id = sanitizeDocId('inteqal');
  const paymentReference = `SHU-INT-${Date.now().toString(36).toUpperCase()}`;
  const cleanPhoto = clampStr(input.photoUrl, BLUEPRINT_LIMITS.inteqalPhotoMax);
  const cleanAge = clampStr(input.age, BLUEPRINT_LIMITS.inteqalAgeMax);
  const cleanBirthDate = clampStr(input.birthDate, 10);
  const cleanCondolence = clampStr(input.condolenceNotice, BLUEPRINT_LIMITS.inteqalNoticeMax);
  const cleanBurialTime = clampStr(input.burialTime, BLUEPRINT_LIMITS.inteqalBurialTimeMax);

  await validateEventDatesBeforeSave({
    kind: 'inteqal',
    burialDate: input.burialDate,
  });

  const expiresAtMs = computeInteqalExpiryMs(input.burialDate, cleanBurialTime);
  if (expiresAtMs === null) {
    throw new Error('Please enter a valid burial date and Namaz-e-Janaza time.');
  }
  const expiresAtTimestamp = Timestamp.fromMillis(expiresAtMs);

  const record: InteqalAnnouncement = {
    id,
    deceasedName: clampStr(input.deceasedName, BLUEPRINT_LIMITS.inteqalNameMax),
    fatherName: clampStr(input.fatherName, BLUEPRINT_LIMITS.inteqalNameMax),
    ...(cleanPhoto ? { photoUrl: cleanPhoto } : {}),
    ...(cleanAge ? { age: cleanAge } : {}),
    ...(cleanBirthDate ? { birthDate: cleanBirthDate } : {}),
    gender: input.gender,
    burialDate: input.burialDate,
    burialTime: cleanBurialTime,
    applicantName: clampStr(input.applicantName, BLUEPRINT_LIMITS.inteqalNameMax),
    applicantContact: clampStr(input.applicantContact, BLUEPRINT_LIMITS.contactMax),
    applicantRelation: clampStr(input.applicantRelation, BLUEPRINT_LIMITS.inteqalRelationMax),
    requestNamazEWehshat: Boolean(input.requestNamazEWehshat),
    graveyardName: clampStr(input.graveyardName, BLUEPRINT_LIMITS.inteqalGraveyardMax),
    graveyardLocation: clampStr(input.graveyardLocation, BLUEPRINT_LIMITS.inteqalLocationMax),
    city: clampStr(input.city, BLUEPRINT_LIMITS.cityMax) || 'Mumbai',
    ...(cleanCondolence ? { condolenceNotice: cleanCondolence } : {}),
    ...(input.parkingAvailability ? { parkingAvailability: input.parkingAvailability } : {}),
    paymentAmountInr: Math.max(51, Math.round(input.paymentAmountInr)),
    paymentMethod: input.paymentMethod,
    paymentReference,
    paymentStatus: 'paid',
    status: 'published',
    expiresAt: expiresAtTimestamp,
    submittedByUid: input.submittedByUid,
  };

  try {
    await setDoc(doc(db, 'inteqalAnnouncements', id), {
      ...record,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `inteqalAnnouncements/${id}`);
  }
}

export type InteqalEditableFields = Pick<
  InteqalAnnouncement,
  | 'deceasedName'
  | 'fatherName'
  | 'photoUrl'
  | 'age'
  | 'birthDate'
  | 'gender'
  | 'burialDate'
  | 'burialTime'
  | 'applicantName'
  | 'applicantContact'
  | 'applicantRelation'
  | 'requestNamazEWehshat'
  | 'graveyardName'
  | 'graveyardLocation'
  | 'city'
  | 'condolenceNotice'
  | 'parkingAvailability'
>;

// Update Existing Inteqal Announcement (Original Publisher Only — Recalculates 24h IST Expiry)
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
  const isAdminActor = isOriginalPublisher
    ? false
    : await checkIsAdmin(currentUser.uid, currentUser.email);
  if (!isOriginalPublisher && !isAdminActor) {
    throw new Error('Only the original publisher or an Admin can edit this Inteqal listing.');
  }
  if (existing.status === 'archived' && !isAdminActor) {
    throw new Error('Archived Inteqal listings can only be restored by an administrator.');
  }

  const cleanPhoto = clampStr(input.photoUrl, BLUEPRINT_LIMITS.inteqalPhotoMax);
  const cleanAge = clampStr(input.age, BLUEPRINT_LIMITS.inteqalAgeMax);
  const cleanBirthDate = clampStr(input.birthDate, 10);
  const cleanCondolence = clampStr(input.condolenceNotice, BLUEPRINT_LIMITS.inteqalNoticeMax);
  const cleanBurialTime = clampStr(input.burialTime, BLUEPRINT_LIMITS.inteqalBurialTimeMax);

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
    expiresAtMs > Date.now() ? 'published' : 'expired';

  const updatedFields = {
    deceasedName: clampStr(input.deceasedName, BLUEPRINT_LIMITS.inteqalNameMax),
    fatherName: clampStr(input.fatherName, BLUEPRINT_LIMITS.inteqalNameMax),
    gender: input.gender,
    burialDate: input.burialDate,
    burialTime: cleanBurialTime,
    applicantName: clampStr(input.applicantName, BLUEPRINT_LIMITS.inteqalNameMax),
    applicantContact: clampStr(input.applicantContact, BLUEPRINT_LIMITS.contactMax),
    applicantRelation: clampStr(input.applicantRelation, BLUEPRINT_LIMITS.inteqalRelationMax),
    requestNamazEWehshat: Boolean(input.requestNamazEWehshat),
    graveyardName: clampStr(input.graveyardName, BLUEPRINT_LIMITS.inteqalGraveyardMax),
    graveyardLocation: clampStr(input.graveyardLocation, BLUEPRINT_LIMITS.inteqalLocationMax),
    city: clampStr(input.city, BLUEPRINT_LIMITS.cityMax) || 'Mumbai',
  };

  try {
    await updateDoc(ref, {
      ...updatedFields,
      ...(cleanPhoto ? { photoUrl: cleanPhoto } : { photoUrl: deleteField() }),
      ...(cleanAge ? { age: cleanAge } : { age: deleteField() }),
      ...(cleanBirthDate ? { birthDate: cleanBirthDate } : { birthDate: deleteField() }),
      ...(cleanCondolence ? { condolenceNotice: cleanCondolence } : { condolenceNotice: deleteField() }),
      ...(input.parkingAvailability
        ? { parkingAvailability: input.parkingAvailability }
        : { parkingAvailability: deleteField() }),
      expiresAt: expiresAtTimestamp,
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });

    const merged: InteqalAnnouncement = {
      ...existing,
      ...updatedFields,
      ...(cleanPhoto ? { photoUrl: cleanPhoto } : {}),
      ...(cleanAge ? { age: cleanAge } : {}),
      ...(cleanBirthDate ? { birthDate: cleanBirthDate } : {}),
      ...(cleanCondolence ? { condolenceNotice: cleanCondolence } : {}),
      ...(input.parkingAvailability ? { parkingAvailability: input.parkingAvailability } : {}),
      expiresAt: expiresAtTimestamp,
      status: nextStatus,
    };
    if (!cleanPhoto) delete merged.photoUrl;
    if (!cleanAge) delete merged.age;
    if (!cleanBirthDate) delete merged.birthDate;
    if (!cleanCondolence) delete merged.condolenceNotice;
    if (!input.parkingAvailability) delete merged.parkingAvailability;
    return merged;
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
    await deleteDoc(doc(db, 'inteqalAnnouncements', announcementId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `inteqalAnnouncements/${announcementId}`);
  }
}

export async function adminDeleteInteqalAnnouncement(announcementId: string): Promise<void> {
  try {
    const ref = doc(db, 'inteqalAnnouncements', announcementId);
    const snap = await getDoc(ref);
    const existing = snap.exists() ? (snap.data() as InteqalAnnouncement) : null;
    await deleteDoc(ref);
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
  updates: Partial<Pick<PromotionalBanner, 'status' | 'startDate' | 'endDate' | 'placement' | 'linkUrl'>>
): Promise<void> {
  try {
    const payload: Record<string, unknown> = {
      updatedAt: serverTimestamp(),
    };
    if (updates.status !== undefined) payload.status = updates.status;
    if (updates.startDate !== undefined) payload.startDate = updates.startDate;
    if (updates.endDate !== undefined) payload.endDate = updates.endDate;
    if (updates.placement !== undefined) payload.placement = updates.placement;
    if (updates.linkUrl !== undefined) {
      const trimmed = updates.linkUrl.trim();
      if (!trimmed) {
        payload.linkUrl = deleteField();
      } else {
        const safeUrl = sanitizeExternalBannerUrl(trimmed);
        if (!safeUrl) {
          throw new Error('Please enter a valid external URL (e.g. https://instagram.com/yourpage).');
        }
        payload.linkUrl = clampStr(safeUrl, 400);
      }
    }
    await updateDoc(doc(db, 'banners', bannerId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `banners/${bannerId}`);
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
  updates: Partial<Pick<CommunityEvent, 'status' | 'moderationStatus'>>
): Promise<void> {
  try {
    const ref = doc(db, 'events', eventId);
    const snap = await getDoc(ref);
    const existing = snap.exists() ? (snap.data() as CommunityEvent) : null;
    const legacyPatch = buildLegacyEventRepairPatch(eventId, existing);
    await updateDoc(ref, {
      ...legacyPatch,
      ...updates,
      updatedAt: serverTimestamp(),
    });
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

export async function deleteCommunityEvent(eventId: string): Promise<void> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error('Please sign in with your verified account before deleting an event.');
  }
  try {
    await deleteDoc(doc(db, 'events', eventId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `events/${eventId}`);
  }
}

export async function adminDeleteEvent(eventId: string): Promise<void> {
  try {
    const ref = doc(db, 'events', eventId);
    const snap = await getDoc(ref);
    const existing = snap.exists() ? (snap.data() as CommunityEvent) : null;
    await deleteDoc(ref);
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
    await setDoc(doc(db, 'appSettings', settings.id), {
      id: settings.id,
      pastEventRetentionDays: Math.min(3650, Math.max(7, Math.round(settings.pastEventRetentionDays || 30))),
      autoArchivePastEvents: Boolean(settings.autoArchivePastEvents),
      defaultCity: clampStr(settings.defaultCity, BLUEPRINT_LIMITS.cityMax) || 'Mumbai',
      eventPublishingFeeInr: cleanFee,
      taxRatePercent: cleanTax,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `appSettings/${settings.id}`);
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

      const namazCat = existingCats.get('cat_namaz');
      if (namazCat) {
        syncBatch.delete(doc(db, 'categories', 'cat_namaz'));
        hasChanges = true;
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
      batch.set(doc(db, 'events', ev.id), {
        ...ev,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'appSettings', 'global'), {
      id: 'global',
      pastEventRetentionDays: 30,
      autoArchivePastEvents: true,
      defaultCity: 'Mumbai',
      eventPublishingFeeInr: 199,
      taxRatePercent: 0,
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

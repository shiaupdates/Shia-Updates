import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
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
  AdminActivityLogRecord,
  AdminCmsPageRecord,
  AdminManagedPlatformSettings,
  AdminModulePermissionKey,
  AdminNotificationCampaign,
  AdminPanelRole,
  BusinessProfile,
  BusinessPromotionListing,
  BusinessPromotionPackage,
  BusinessPromotionPaymentRecord,
  BusinessPromotionPricingRule,
  BusinessStatus,
  CommunityEvent,
  DonationCampaign,
  DonationRecord,
  OrganizerProfile,
  PaymentTransactionRecord,
  PreacherProfile,
  PricingRuleRecord,
  PromotionApprovalStatus,
  PromotionPlacementOption,
  RolePermissionMatrixRecord,
  type WorldwideLocationNode,
} from '../types';
import {
  isValidPhone10Digits,
  normalizePhone10Digits,
  PROMOTION_BRAND_MAX_LEN,
  PROMOTION_LINK_MAX_LEN,
  PROMOTION_TAGLINE_MAX_LEN,
  sanitizeHttpsPromotionUrl,
} from '../utils/promotionHelpers';
import {
  buildInitialBusinessPromotions,
  buildInitialDonationCampaigns,
  buildInitialDonations,
  buildInitialPromotionPayments,
  buildInitialTransactions,
  DEFAULT_PLATFORM_SETTINGS,
  INITIAL_ACTIVITY_LOGS,
  INITIAL_BUSINESS_PACKAGES,
  INITIAL_BUSINESS_PLACEMENTS,
  INITIAL_BUSINESS_PROFILES,
  INITIAL_BUSINESS_PROMOTION_PRICING,
  INITIAL_CMS_PAGES,
  INITIAL_NOTIFICATION_CAMPAIGNS,
  INITIAL_ORGANIZERS,
  INITIAL_PREACHERS,
  INITIAL_PRICING_RULES,
  INITIAL_ROLE_PERMISSIONS,
  INITIAL_WORLDWIDE_LOCATIONS,
} from '../data/adminSeedData';
import { normalizeContactVisibility } from '../utils/contactPrivacy';
import { isFatehaCategoryLike } from '../utils/eventDateValidation';
import { computeEventEndDateTimeMs } from '../utils/eventExpiry';
import {
  adminSetUserVerifiedOrganizer,
  getPrivateContactDocRef,
  primePrivateContactCache,
  publishCityNotification,
  sanitizeDocId,
  validateEventDatesBeforeSave,
} from './firestoreService';

const ADMIN_CACHE_KEYS = {
  organizers: 'su_admin_cache_organizers_v1',
  preachers: 'su_admin_cache_preachers_v1',
  locations: 'su_admin_cache_locations_v1',
  pricingRules: 'su_admin_cache_pricing_v1',
  transactions: 'su_admin_cache_transactions_v2',
  cmsPages: 'su_admin_cache_cms_v1',
  campaigns: 'su_admin_cache_campaigns_v1',
  activityLogs: 'su_admin_cache_logs_v1',
  rolePermissions: 'su_admin_cache_roles_v1',
  platformSettings: 'su_admin_cache_platform_settings_v1',
  businesses: 'su_admin_cache_businesses_v1',
  businessPromotions: 'su_admin_cache_biz_promotions_v1',
  promotionPlacements: 'su_admin_cache_promo_placements_v1',
  promotionPackages: 'su_admin_cache_promo_packages_v1',
  promotionPricing: 'su_admin_cache_promo_pricing_v1',
  promotionPayments: 'su_admin_cache_promo_payments_v1',
  donationCampaigns: 'su_admin_cache_donation_campaigns_v1',
  donationsExtended: 'su_admin_cache_donations_ext_v1',
} as const;

function readCache<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeCache<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export interface AdminSubscriptionOptions {
  maxLimit?: number;
  onRawCount?: (count: number) => void;
}

function subscribeCollectionWithFallback<T extends { id: string }>(
  collectionName: string,
  cacheKey: string,
  starterData: T[],
  onData: (items: T[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  const effectiveLimit =
    typeof options?.maxLimit === 'number' && options.maxLimit > 0 ? options.maxLimit : 200;
  const initialLocal = readCache<T[]>(cacheKey, starterData);
  onData(initialLocal.length > 0 ? initialLocal : starterData);

  return onSnapshot(
    query(collection(db, collectionName), limit(effectiveLimit)),
    (snap) => {
      options?.onRawCount?.(snap.docs.length);
      if (snap.empty) {
        const cached = readCache<T[]>(cacheKey, starterData);
        onData(cached.length > 0 ? cached : starterData);
        return;
      }
      const docs = snap.docs.map((d) => d.data() as T);
      // Merge live docs over starter baseline by ID so curated global items stay populated if partial
      const mergedMap: Record<string, T> = {};
      for (const s of starterData) mergedMap[s.id] = s;
      for (const d of docs) mergedMap[d.id] = d;
      const merged = Object.values(mergedMap);
      writeCache(cacheKey, merged);
      onData(merged);
    },
    (err) => {
      if (isFirestoreQuotaError(err)) {
        notifyFirestoreQuotaExceeded(err);
      } else if (!isFirestoreOfflineOrUnavailableError(err)) {
        // Non-fatal fallback for unseeded or restricted views
      }
      const cached = readCache<T[]>(cacheKey, starterData);
      onData(cached.length > 0 ? cached : starterData);
    }
  );
}

export function subscribeOrganizersAdmin(
  onData: (items: OrganizerProfile[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  return subscribeCollectionWithFallback(
    'organizers',
    ADMIN_CACHE_KEYS.organizers,
    INITIAL_ORGANIZERS,
    onData,
    options
  );
}

export function subscribePreachersAdmin(
  onData: (items: PreacherProfile[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  return subscribeCollectionWithFallback(
    'preachers',
    ADMIN_CACHE_KEYS.preachers,
    INITIAL_PREACHERS,
    onData,
    options
  );
}

export function subscribeWorldwideLocationsAdmin(
  onData: (items: WorldwideLocationNode[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  return subscribeCollectionWithFallback(
    'locations',
    ADMIN_CACHE_KEYS.locations,
    INITIAL_WORLDWIDE_LOCATIONS,
    onData,
    options
  );
}

export function subscribePricingRulesAdmin(
  onData: (items: PricingRuleRecord[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  return subscribeCollectionWithFallback(
    'pricingRules',
    ADMIN_CACHE_KEYS.pricingRules,
    INITIAL_PRICING_RULES,
    onData,
    options
  );
}

export function subscribeTransactionsAdmin(
  onData: (items: PaymentTransactionRecord[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  return subscribeCollectionWithFallback(
    'transactions',
    ADMIN_CACHE_KEYS.transactions,
    buildInitialTransactions(),
    (items) => {
      onData([...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    },
    options
  );
}

export function subscribeCmsPagesAdmin(
  onData: (items: AdminCmsPageRecord[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  return subscribeCollectionWithFallback(
    'cmsPages',
    ADMIN_CACHE_KEYS.cmsPages,
    INITIAL_CMS_PAGES,
    onData,
    options
  );
}

export function subscribeNotificationCampaignsAdmin(
  onData: (items: AdminNotificationCampaign[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  return subscribeCollectionWithFallback(
    'notificationCampaigns',
    ADMIN_CACHE_KEYS.campaigns,
    INITIAL_NOTIFICATION_CAMPAIGNS,
    (items) => {
      onData([...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    },
    options
  );
}

export function subscribeAdminActivityLogs(
  onData: (items: AdminActivityLogRecord[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  return subscribeCollectionWithFallback(
    'adminActivityLogs',
    ADMIN_CACHE_KEYS.activityLogs,
    INITIAL_ACTIVITY_LOGS,
    (items) => {
      onData([...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    },
    options
  );
}

export function subscribeRolePermissionsAdmin(
  onData: (items: RolePermissionMatrixRecord[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  return subscribeCollectionWithFallback(
    'rolePermissions',
    ADMIN_CACHE_KEYS.rolePermissions,
    INITIAL_ROLE_PERMISSIONS,
    onData,
    options
  );
}

export function loadPlatformSettingsExtended(): AdminManagedPlatformSettings {
  return readCache<AdminManagedPlatformSettings>(
    ADMIN_CACHE_KEYS.platformSettings,
    DEFAULT_PLATFORM_SETTINGS
  );
}

export function savePlatformSettingsExtended(next: AdminManagedPlatformSettings): void {
  writeCache(ADMIN_CACHE_KEYS.platformSettings, next);
}

async function fetchClientAuditIp(): Promise<string> {
  try {
    const res = await fetch('/api/admin/audit-meta');
    if (res.ok) {
      const data = (await res.json()) as { ip?: string };
      if (data?.ip) return data.ip;
    }
  } catch {
    // Non-blocking fallback
  }
  return '127.0.0.1';
}

export async function recordAdminActivityLog(input: {
  adminName: string;
  adminRole: AdminPanelRole | string;
  action: string;
  module: AdminModulePermissionKey | 'auth';
  targetLabel?: string;
  details: string;
}): Promise<void> {
  const user = auth.currentUser;
  const id = sanitizeDocId('alog');
  const ipAddress = await fetchClientAuditIp();
  const entry: AdminActivityLogRecord = {
    id,
    adminUid: user?.uid || 'admin_session',
    adminName: input.adminName || user?.displayName || 'Administrator',
    adminRole: input.adminRole,
    action: input.action,
    module: input.module,
    ...(input.targetLabel ? { targetLabel: input.targetLabel } : {}),
    ipAddress,
    details: input.details,
    createdAt: new Date().toISOString(),
  };

  const current = readCache<AdminActivityLogRecord[]>(
    ADMIN_CACHE_KEYS.activityLogs,
    INITIAL_ACTIVITY_LOGS
  );
  writeCache(ADMIN_CACHE_KEYS.activityLogs, [entry, ...current].slice(0, 200));

  if (!user) return;
  try {
    await setDoc(doc(db, 'adminActivityLogs', id), entry);
  } catch {
    // Cached locally if Firestore quota or rules restrict
  }
}

function upsertLocalItem<T extends { id: string }>(key: string, starter: T[], item: T): T[] {
  const existing = readCache<T[]>(key, starter);
  const idx = existing.findIndex((x) => x.id === item.id);
  const next = idx >= 0 ? existing.map((x) => (x.id === item.id ? item : x)) : [item, ...existing];
  writeCache(key, next);
  return next;
}

function removeLocalItem<T extends { id: string }>(key: string, starter: T[], id: string): T[] {
  const existing = readCache<T[]>(key, starter);
  const next = existing.filter((x) => x.id !== id);
  writeCache(key, next);
  return next;
}

export async function saveOrganizerAdmin(
  input: Omit<OrganizerProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<OrganizerProfile> {
  const id = input.id && input.id.trim() ? input.id.trim() : sanitizeDocId('org');
  const cleanLinkedUid = input.linkedUid && input.linkedUid.trim() ? input.linkedUid.trim() : undefined;
  const record: OrganizerProfile = {
    ...input,
    id,
    verified: Boolean(input.verified),
    ...(cleanLinkedUid ? { linkedUid: cleanLinkedUid } : {}),
  };
  if (!cleanLinkedUid) {
    delete record.linkedUid;
  }
  upsertLocalItem(ADMIN_CACHE_KEYS.organizers, INITIAL_ORGANIZERS, record);
  try {
    await setDoc(doc(db, 'organizers', id), {
      ...record,
      ...(!cleanLinkedUid && input.id ? { linkedUid: deleteField() } : {}),
      updatedAt: serverTimestamp(),
      ...(input.id ? {} : { createdAt: serverTimestamp() }),
    }, { merge: true });
    if (cleanLinkedUid) {
      await adminSetUserVerifiedOrganizer(cleanLinkedUid, Boolean(record.verified));
    }
  } catch (err) {
    if (!isFirestoreQuotaError(err) && !isFirestoreOfflineOrUnavailableError(err)) {
      throw err;
    }
  }
  return record;
}

export async function adminSetOrganizerVerified(
  org: OrganizerProfile,
  verified: boolean
): Promise<OrganizerProfile> {
  const updated: OrganizerProfile = {
    ...org,
    verified,
  };
  upsertLocalItem(ADMIN_CACHE_KEYS.organizers, INITIAL_ORGANIZERS, updated);
  try {
    await setDoc(
      doc(db, 'organizers', org.id),
      {
        id: updated.id,
        name: updated.name,
        organizationName: updated.organizationName,
        country: updated.country,
        city: updated.city,
        status: updated.status,
        verified,
        ...(updated.linkedUid ? { linkedUid: updated.linkedUid } : {}),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (err) {
    if (!isFirestoreQuotaError(err) && !isFirestoreOfflineOrUnavailableError(err)) {
      throw err;
    }
  }

  if (org.linkedUid) {
    try {
      await adminSetUserVerifiedOrganizer(org.linkedUid, verified);
    } catch {
      // Non-blocking user sync
    }
  }

  // Cascade verified badge onto events matching this organizer/masjid/anjuman name
  try {
    const exactNames = Array.from(
      new Set(
        [org.organizationName, org.name]
          .map((n) => (n || '').trim())
          .filter(Boolean)
      )
    );
    if (exactNames.length > 0) {
      const snaps = await Promise.all(
        exactNames.map((name) =>
          getDocs(query(collection(db, 'events'), where('organizerName', '==', name)))
        )
      );
      const refMap = new Map<string, typeof snaps[number]['docs'][number]['ref']>();
      for (const snap of snaps) {
        for (const d of snap.docs) {
          refMap.set(d.id, d.ref);
        }
      }
      const matchingRefs = Array.from(refMap.values());
      for (let i = 0; i < matchingRefs.length; i += 350) {
        const batch = writeBatch(db);
        matchingRefs.slice(i, i + 350).forEach((r) => {
          batch.update(r, {
            isVerifiedOrganizer: verified,
            updatedAt: serverTimestamp(),
          });
        });
        await batch.commit();
      }
    }
  } catch {
    // Non-blocking cascade for offline/seed environments
  }

  return updated;
}

export async function deleteOrganizerAdmin(id: string): Promise<void> {
  removeLocalItem(ADMIN_CACHE_KEYS.organizers, INITIAL_ORGANIZERS, id);
  try {
    await deleteDoc(doc(db, 'organizers', id));
  } catch {
    // Local removal completed
  }
}

export async function savePreacherAdmin(
  input: Omit<PreacherProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<PreacherProfile> {
  const id = input.id && input.id.trim() ? input.id.trim() : sanitizeDocId('pr');
  const record: PreacherProfile = {
    ...input,
    id,
  };
  upsertLocalItem(ADMIN_CACHE_KEYS.preachers, INITIAL_PREACHERS, record);
  try {
    await setDoc(doc(db, 'preachers', id), {
      ...record,
      updatedAt: serverTimestamp(),
      ...(input.id ? {} : { createdAt: serverTimestamp() }),
    }, { merge: true });
  } catch (err) {
    if (!isFirestoreQuotaError(err) && !isFirestoreOfflineOrUnavailableError(err)) {
      throw err;
    }
  }
  return record;
}

export async function deletePreacherAdmin(id: string): Promise<void> {
  removeLocalItem(ADMIN_CACHE_KEYS.preachers, INITIAL_PREACHERS, id);
  try {
    await deleteDoc(doc(db, 'preachers', id));
  } catch {
    // Local removal completed
  }
}

export async function saveWorldwideLocationAdmin(
  input: Omit<WorldwideLocationNode, 'id' | 'createdAt'> & { id?: string }
): Promise<WorldwideLocationNode> {
  const id = input.id && input.id.trim() ? input.id.trim() : sanitizeDocId('loc');
  const record: WorldwideLocationNode = {
    ...input,
    id,
  };
  upsertLocalItem(ADMIN_CACHE_KEYS.locations, INITIAL_WORLDWIDE_LOCATIONS, record);
  try {
    await setDoc(doc(db, 'locations', id), {
      ...record,
      createdAt: serverTimestamp(),
    }, { merge: true });
  } catch (err) {
    if (!isFirestoreQuotaError(err) && !isFirestoreOfflineOrUnavailableError(err)) {
      throw err;
    }
  }
  return record;
}

export async function deleteWorldwideLocationAdmin(id: string): Promise<void> {
  removeLocalItem(ADMIN_CACHE_KEYS.locations, INITIAL_WORLDWIDE_LOCATIONS, id);
  try {
    await deleteDoc(doc(db, 'locations', id));
  } catch {
    // Local removal completed
  }
}

export async function savePricingRuleAdmin(rule: PricingRuleRecord): Promise<PricingRuleRecord> {
  const id = rule.id || `price_${rule.categoryId}`;
  const clean: PricingRuleRecord = { ...rule, id };
  upsertLocalItem(ADMIN_CACHE_KEYS.pricingRules, INITIAL_PRICING_RULES, clean);
  try {
    await setDoc(doc(db, 'pricingRules', id), {
      ...clean,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  } catch (err) {
    if (!isFirestoreQuotaError(err) && !isFirestoreOfflineOrUnavailableError(err)) {
      throw err;
    }
  }
  return clean;
}

export async function updateTransactionStatusAdmin(
  txn: PaymentTransactionRecord,
  nextStatus: PaymentTransactionRecord['status'],
  refundReason?: string
): Promise<PaymentTransactionRecord> {
  const updated: PaymentTransactionRecord = {
    ...txn,
    status: nextStatus,
    ...(refundReason ? { refundReason } : {}),
    ...(nextStatus === 'refunded' ? { refundedAt: new Date().toISOString() } : {}),
  };
  upsertLocalItem(ADMIN_CACHE_KEYS.transactions, buildInitialTransactions(), updated);
  try {
    await setDoc(doc(db, 'transactions', txn.id), updated, { merge: true });
  } catch {
    // Fallback cached locally
  }
  return updated;
}

export async function saveCmsPageAdmin(page: AdminCmsPageRecord): Promise<AdminCmsPageRecord> {
  const updated: AdminCmsPageRecord = {
    ...page,
    updatedAt: new Date().toISOString(),
  };
  upsertLocalItem(ADMIN_CACHE_KEYS.cmsPages, INITIAL_CMS_PAGES, updated);
  try {
    await setDoc(doc(db, 'cmsPages', page.id), updated, { merge: true });
  } catch (err) {
    if (!isFirestoreQuotaError(err) && !isFirestoreOfflineOrUnavailableError(err)) {
      throw err;
    }
  }
  return updated;
}

export async function sendNotificationCampaignAdmin(
  input: Omit<AdminNotificationCampaign, 'id' | 'createdAt'>
): Promise<AdminNotificationCampaign> {
  const id = sanitizeDocId('camp');
  const campaign: AdminNotificationCampaign = {
    ...input,
    id,
    createdAt: new Date().toISOString(),
  };
  upsertLocalItem(ADMIN_CACHE_KEYS.campaigns, INITIAL_NOTIFICATION_CAMPAIGNS, campaign);
  try {
    await setDoc(doc(db, 'notificationCampaigns', id), campaign);
    if (campaign.status === 'sent') {
      await publishCityNotification({
        targetUid: 'all',
        city: campaign.targetCountry === 'All Countries' ? 'Mumbai' : campaign.targetCountry,
        title: campaign.title,
        message: campaign.message,
        type: 'announcement',
        ...(campaign.eventId ? { eventId: campaign.eventId } : {}),
      });
    }
  } catch {
    // Fallback cached locally
  }
  return campaign;
}

export async function saveRolePermissionMatrixAdmin(
  record: RolePermissionMatrixRecord
): Promise<RolePermissionMatrixRecord> {
  upsertLocalItem(ADMIN_CACHE_KEYS.rolePermissions, INITIAL_ROLE_PERMISSIONS, record);
  try {
    await setDoc(doc(db, 'rolePermissions', record.id), {
      ...record,
      updatedAt: serverTimestamp(),
    }, { merge: true });
  } catch {
    // Non-owner or quota fallback handled cleanly
  }
  return record;
}

export async function adminExtendEventListing(
  event: CommunityEvent,
  extraDays: number
): Promise<void> {
  const baseEnd = event.endDate && event.endDate >= event.eventDate ? event.endDate : event.eventDate;
  const baseDate = new Date(`${baseEnd}T00:00:00`);
  baseDate.setDate(baseDate.getDate() + Math.max(1, extraDays));
  const nextEndDate = `${baseDate.getFullYear()}-${String(baseDate.getMonth() + 1).padStart(2, '0')}-${String(baseDate.getDate()).padStart(2, '0')}`;
  const currentDuration = event.durationDays || event.fatehaDays || 1;
  const nextDuration = Math.min(365, currentDuration + Math.max(1, extraDays));

  const ref = doc(db, 'events', event.id);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const endMs = computeEventEndDateTimeMs({
    categoryId: event.categoryId,
    categoryName: event.categoryName,
    eventDate: event.eventDate,
    endDate: nextEndDate,
    fatehaDays: nextDuration,
    startTime: event.startTime,
    endTime: event.endTime,
    status: 'published',
  });
  await updateDoc(ref, {
    endDate: nextEndDate,
    durationDays: nextDuration,
    listingExpiresAt: nextEndDate,
    ...(endMs !== null
      ? {
          endDateTime: Timestamp.fromMillis(endMs),
          expireAt: Timestamp.fromMillis(endMs + 24 * 60 * 60 * 1000),
        }
      : {}),
    status: 'published',
    moderationStatus: 'approved',
    updatedAt: serverTimestamp(),
  });
}

export async function adminSaveFullEventDetails(
  payload: Omit<CommunityEvent, 'yesCount' | 'noCount' | 'maybeCount' | 'totalResponses' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser || !isFirebaseUserVerified(currentUser)) {
    throw new Error('Verified Admin authentication required.');
  }

  const incomingId = typeof payload.id === 'string' ? payload.id.trim() : '';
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
  const isFatehaCategoryId = isFatehaCategoryLike(payload.categoryId, payload.categoryName);

  const cleanOptional = (val: string | undefined, max?: number) => {
    const trimmed = val && val.trim() ? val.trim() : '';
    if (!trimmed) return undefined;
    return typeof max === 'number' ? trimmed.slice(0, max) : trimmed;
  };

  await validateEventDatesBeforeSave({
    kind: 'event',
    categoryId: payload.categoryId,
    categoryName: payload.categoryName,
    eventDate: payload.eventDate,
    endDate: isFatehaCategoryId ? undefined : cleanOptional(payload.endDate, 10),
    expiredDate: cleanOptional(payload.expiredDate, 10),
  });
  const normalizeTime = (val: string | undefined): string | undefined => {
    const trimmed = (val || '').trim();
    if (!trimmed) return undefined;
    const m = /^(\d{1,2}):(\d{2})$/.exec(trimmed);
    if (!m) return undefined;
    const h = Number(m[1]);
    const mins = Number(m[2]);
    if (!Number.isInteger(h) || !Number.isInteger(mins) || h < 0 || h > 23 || mins < 0 || mins > 59) {
      return undefined;
    }
    return `${String(h).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
  };

  const cleanTitle = (payload.title || '').trim().slice(0, BLUEPRINT_LIMITS.titleMax);
  const cleanDescription = (payload.description || '').trim().slice(0, BLUEPRINT_LIMITS.descriptionMax);
  const cleanContact = (payload.contactNumber || '').trim().slice(0, BLUEPRINT_LIMITS.contactMax);
  const cleanCity = cleanOptional(payload.city, BLUEPRINT_LIMITS.cityMax);
  const cleanOrganizerName = cleanOptional(payload.organizerName, BLUEPRINT_LIMITS.organizerMax);
  const cleanVenueName = cleanOptional(payload.venueName, BLUEPRINT_LIMITS.venueMax);

  if (cleanTitle.length < 3) {
    throw new Error('Event title must be at least 3 characters.');
  }
  if (cleanDescription.length < 10) {
    throw new Error('Event description must be at least 10 characters.');
  }
  if (cleanContact.length < 6) {
    throw new Error('Please provide a valid contact number (at least 6 characters).');
  }
  if (!isFatehaCategoryId && (!cleanCity || cleanCity.length < 2)) {
    throw new Error('Please provide a valid city for the event location.');
  }

  const resolvedAdminCategory = (payload.categoryName || 'Majlis').trim().slice(0, 60);
  const resolvedOwnerUid = payload.organizerId || currentUser.uid;
  const baseData: Record<string, unknown> = {
    id,
    title: cleanTitle,
    categoryId: payload.categoryId,
    categoryName: resolvedAdminCategory,
    category: resolvedAdminCategory,
    description: cleanDescription,
    audienceType: isFatehaCategoryId ? 'both' : payload.audienceType,
    eventDate: payload.eventDate,
    organizerId: resolvedOwnerUid,
    contactVisibility: normalizeContactVisibility(payload),
    foodAvailable: isFatehaCategoryId ? false : Boolean(payload.foodAvailable),
    status: payload.status,
    moderationStatus: payload.moderationStatus || 'approved',
    updatedAt: serverTimestamp(),
  };

  if (cleanOptional(payload.hijriDate, 80)) {
    baseData.hijriDate = cleanOptional(payload.hijriDate, 80);
  }
  if (cleanOrganizerName) baseData.organizerName = cleanOrganizerName;
  if (cleanCity) baseData.city = cleanCity;
  if (cleanVenueName) baseData.venueName = cleanVenueName;
  const cleanSubcategory = cleanOptional(payload.subcategory, BLUEPRINT_LIMITS.subcategoryMax);
  if (cleanSubcategory) {
    baseData.subcategory = cleanSubcategory;
  }
  const cleanSubcategoryCustomName =
    cleanSubcategory === 'Other'
      ? cleanOptional(payload.subcategoryCustomName, BLUEPRINT_LIMITS.subcategoryCustomNameMax)
      : undefined;
  if (cleanSubcategoryCustomName) {
    baseData.subcategoryCustomName = cleanSubcategoryCustomName;
  }
  const rawAdminImage =
    payload.imageUrl ||
    (isFatehaCategoryId ? payload.deceasedPhoto || payload.posterUrl : payload.posterUrl || payload.deceasedPhoto);
  const cleanImageUrl = cleanOptional(rawAdminImage, BLUEPRINT_LIMITS.eventPosterMax);
  const cleanThumbnailUrl = cleanOptional(payload.thumbnailUrl, BLUEPRINT_LIMITS.thumbnailMax);
  const cleanImageType: 'landscape' | 'portrait' =
    payload.imageType === 'portrait' || payload.imageType === 'landscape'
      ? payload.imageType
      : isFatehaCategoryId
      ? 'portrait'
      : 'landscape';

  if (cleanImageUrl) {
    baseData.imageUrl = cleanImageUrl;
    baseData.imageType = cleanImageType;
    if (!cleanImageUrl.startsWith('data:')) {
      if (isFatehaCategoryId) baseData.deceasedPhoto = cleanImageUrl;
      else baseData.posterUrl = cleanImageUrl;
    }
  }
  if (cleanThumbnailUrl) {
    baseData.thumbnailUrl = cleanThumbnailUrl;
  }
  if (payload.linkedInteqalId && BLUEPRINT_LIMITS.idPattern.test(payload.linkedInteqalId.trim())) {
    baseData.linkedInteqalId = payload.linkedInteqalId.trim().slice(0, BLUEPRINT_LIMITS.idMax);
  }
  if (cleanOptional(payload.linkedInteqalTitle, BLUEPRINT_LIMITS.linkedTitleMax)) {
    baseData.linkedInteqalTitle = cleanOptional(payload.linkedInteqalTitle, BLUEPRINT_LIMITS.linkedTitleMax);
  }
  if (typeof payload.isUrgent === 'boolean') {
    baseData.isUrgent = payload.isUrgent;
  }
  if (payload.deceasedGender === 'male' || payload.deceasedGender === 'female') {
    baseData.deceasedGender = payload.deceasedGender;
  }
  if (cleanOptional(payload.deceasedName, BLUEPRINT_LIMITS.deceasedNameMax)) {
    baseData.deceasedName = cleanOptional(payload.deceasedName, BLUEPRINT_LIMITS.deceasedNameMax);
  }
  if (cleanOptional(payload.deceasedFatherName, BLUEPRINT_LIMITS.deceasedFatherNameMax)) {
    baseData.deceasedFatherName = cleanOptional(payload.deceasedFatherName, BLUEPRINT_LIMITS.deceasedFatherNameMax);
  }
  if (cleanOptional(payload.fatherName || payload.deceasedFatherName, BLUEPRINT_LIMITS.fatherNameMax)) {
    baseData.fatherName = cleanOptional(payload.fatherName || payload.deceasedFatherName, BLUEPRINT_LIMITS.fatherNameMax);
  }
  if (cleanOptional(payload.expiredDate, 10)) {
    baseData.expiredDate = cleanOptional(payload.expiredDate, 10);
  }
  if (typeof payload.fatehaDays === 'number' && Number.isFinite(payload.fatehaDays) && payload.fatehaDays >= 1) {
    baseData.fatehaDays = Math.min(BLUEPRINT_LIMITS.fatehaDaysMax, Math.round(payload.fatehaDays));
  }
  if (cleanOptional(payload.endDate, 10)) baseData.endDate = cleanOptional(payload.endDate, 10);

  const cleanStart = isFatehaCategoryId ? normalizeTime(payload.startTime) : normalizeTime(payload.startTime) || '19:30';
  const cleanEnd = isFatehaCategoryId ? undefined : normalizeTime(payload.endTime);
  if (cleanStart) baseData.startTime = cleanStart;
  if (cleanEnd) baseData.endTime = cleanEnd;

  const computedEndMs = computeEventEndDateTimeMs({
    categoryId: payload.categoryId,
    categoryName: resolvedAdminCategory,
    eventDate: payload.eventDate,
    endDate: cleanOptional(payload.endDate, 10),
    fatehaDays: payload.fatehaDays,
    startTime: cleanStart,
    endTime: cleanEnd,
    status: payload.status,
  });
  if (computedEndMs !== null) {
    baseData.endDateTime = Timestamp.fromMillis(computedEndMs);
    baseData.expireAt = Timestamp.fromMillis(computedEndMs + 24 * 60 * 60 * 1000);
  }
  if (payload.repeatWeekly) {
    baseData.repeatWeekly = true;
  }

  if (!isFatehaCategoryId && cleanOptional(payload.preacherName, BLUEPRINT_LIMITS.preacherMax)) {
    baseData.preacherName = cleanOptional(payload.preacherName, BLUEPRINT_LIMITS.preacherMax);
  }
  if (cleanOptional(payload.address, BLUEPRINT_LIMITS.addressMax)) {
    baseData.address = cleanOptional(payload.address, BLUEPRINT_LIMITS.addressMax);
  }
  if (cleanOptional(payload.mapQuery, BLUEPRINT_LIMITS.addressMax)) {
    baseData.mapQuery = cleanOptional(payload.mapQuery, BLUEPRINT_LIMITS.addressMax);
  }
  if (typeof payload.latitude === 'number' && Number.isFinite(payload.latitude)) {
    baseData.latitude = payload.latitude;
  }
  if (typeof payload.longitude === 'number' && Number.isFinite(payload.longitude)) {
    baseData.longitude = payload.longitude;
  }
  if (!isFatehaCategoryId && payload.foodAvailable && cleanOptional(payload.foodDetails, BLUEPRINT_LIMITS.foodDetailsMax)) {
    baseData.foodDetails = cleanOptional(payload.foodDetails, BLUEPRINT_LIMITS.foodDetailsMax);
  }
  const validAdminParking =
    payload.parkingAvailability === 'two_wheeler' ||
    payload.parkingAvailability === 'two_and_four_wheeler' ||
    payload.parkingAvailability === 'not_available'
      ? payload.parkingAvailability
      : undefined;
  if (!isFatehaCategoryId && validAdminParking) {
    baseData.parkingAvailability = validAdminParking;
  }
  if (cleanOptional(payload.additionalInfo, BLUEPRINT_LIMITS.additionalInfoMax)) {
    baseData.additionalInfo = cleanOptional(payload.additionalInfo, BLUEPRINT_LIMITS.additionalInfoMax);
  }
  if (cleanOptional(payload.country, 80)) baseData.country = cleanOptional(payload.country, 80);
  if (cleanOptional(payload.state, 80)) baseData.state = cleanOptional(payload.state, 80);
  if (cleanOptional(payload.area, 120)) baseData.area = cleanOptional(payload.area, 120);
  if (cleanOptional(payload.purpose, 240)) baseData.purpose = cleanOptional(payload.purpose, 240);
  if (typeof payload.durationDays === 'number' && payload.durationDays >= 1) {
    baseData.durationDays = Math.min(365, Math.round(payload.durationDays));
  }
  if (cleanOptional(payload.listingExpiresAt, 20)) {
    baseData.listingExpiresAt = cleanOptional(payload.listingExpiresAt, 20);
  }
  if (Array.isArray(payload.preacherIds) && payload.preacherIds.length > 0) {
    baseData.preacherIds = payload.preacherIds.slice(0, 20);
  }
  if (cleanOptional(payload.seatingDetails, 400)) baseData.seatingDetails = cleanOptional(payload.seatingDetails, 400);
  if (typeof payload.attendanceEnabled === 'boolean') {
    baseData.attendanceEnabled = payload.attendanceEnabled;
  }
  if (typeof payload.paymentAmountInr === 'number' && payload.paymentAmountInr >= 0) {
    baseData.paymentAmountInr = Math.min(100000, Math.round(payload.paymentAmountInr));
  }
  if (payload.paymentStatus) baseData.paymentStatus = payload.paymentStatus;
  if (Array.isArray(payload.madhkhwanNames) && payload.madhkhwanNames.length > 0) {
    baseData.madhkhwanNames = payload.madhkhwanNames.slice(0, BLUEPRINT_LIMITS.reciterListMax);
  }
  if (Array.isArray(payload.nauhakhwanNames) && payload.nauhakhwanNames.length > 0) {
    baseData.nauhakhwanNames = payload.nauhakhwanNames.slice(0, BLUEPRINT_LIMITS.reciterListMax);
  }
  if (Array.isArray(payload.anjumanGroups) && payload.anjumanGroups.length > 0) {
    baseData.anjumanGroups = payload.anjumanGroups.slice(0, BLUEPRINT_LIMITS.anjumanGroupMax);
  }

  const contactRef = getPrivateContactDocRef('event', id);
  const privateContactPayload = {
    contactNumber: cleanContact,
    ownerUid: resolvedOwnerUid,
    updatedAt: serverTimestamp(),
  };

  try {
    if (isNew) {
      const eventCreatePayload = {
        ...baseData,
        userId: payload.userId || payload.organizerId || currentUser.uid,
        createdBy: currentUser.uid,
        yesCount: 0,
        noCount: 0,
        maybeCount: 0,
        totalResponses: 0,
        viewsCount: 0,
        sharesCount: 0,
        createdAt: serverTimestamp(),
      };
      const batch = writeBatch(db);
      batch.set(ref, eventCreatePayload);
      batch.set(contactRef, privateContactPayload);
      await batch.commit();
    } else {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        throw new Error(
          `The event you are trying to update could not be found (ID: ${id}). No replacement event was created.`
        );
      }
      const existingData = snap.data() as Record<string, unknown>;
      const clearIfPresent = (present: boolean, field: string): Record<string, unknown> =>
        !present && Object.prototype.hasOwnProperty.call(existingData, field)
          ? { [field]: deleteField() }
          : {};

      const legacyRepair: Record<string, unknown> = {};
      if (!(existingData.createdAt instanceof Timestamp)) {
        legacyRepair.createdAt = serverTimestamp();
      }
      const safeYes = typeof existingData.yesCount === 'number' && Number.isInteger(existingData.yesCount) && existingData.yesCount >= 0 ? existingData.yesCount : 0;
      const safeNo = typeof existingData.noCount === 'number' && Number.isInteger(existingData.noCount) && existingData.noCount >= 0 ? existingData.noCount : 0;
      const safeMaybe = typeof existingData.maybeCount === 'number' && Number.isInteger(existingData.maybeCount) && existingData.maybeCount >= 0 ? existingData.maybeCount : 0;
      if (existingData.yesCount !== safeYes) legacyRepair.yesCount = safeYes;
      if (existingData.noCount !== safeNo) legacyRepair.noCount = safeNo;
      if (existingData.maybeCount !== safeMaybe) legacyRepair.maybeCount = safeMaybe;
      if (typeof existingData.totalResponses !== 'number' || !Number.isInteger(existingData.totalResponses) || existingData.totalResponses < 0) {
        legacyRepair.totalResponses = safeYes + safeNo + safeMaybe;
      }
      if (typeof existingData.paymentAmountInr === 'number' && !Number.isInteger(existingData.paymentAmountInr)) {
        legacyRepair.paymentAmountInr = Math.min(100000, Math.max(0, Math.round(existingData.paymentAmountInr)));
      }
      if (typeof existingData.paymentReference === 'string' && existingData.paymentReference.length < 6) {
        legacyRepair.paymentReference = deleteField();
      }
      if (
        Object.prototype.hasOwnProperty.call(existingData, 'paymentGateway') &&
        existingData.paymentGateway !== 'manual_exempt'
      ) {
        legacyRepair.paymentGateway = deleteField();
      }
      if (
        Object.prototype.hasOwnProperty.call(existingData, 'paymentMethod') &&
        existingData.paymentMethod !== 'upi' &&
        existingData.paymentMethod !== 'card' &&
        existingData.paymentMethod !== 'netbanking'
      ) {
        legacyRepair.paymentMethod = deleteField();
      }

      const optionalFieldsToClear = [
        'contactNumber',
        'showContactPublicly',
        'organizerName',
        'venueName',
        'city',
        'subcategory',
        'subcategoryCustomName',
        'posterUrl',
        'imageUrl',
        'thumbnailUrl',
        'imageType',
        'linkedInteqalId',
        'linkedInteqalTitle',
        'deceasedPhoto',
        'deceasedGender',
        'deceasedName',
        'deceasedFatherName',
        'fatherName',
        'expiredDate',
        'fatehaDays',
        'endDate',
        'startTime',
        'endTime',
        'preacherName',
        'address',
        'mapQuery',
        'latitude',
        'longitude',
        'foodDetails',
        'parkingAvailability',
        'additionalInfo',
        'country',
        'state',
        'area',
        'purpose',
        'preacherIds',
        'seatingDetails',
        'madhkhwanNames',
        'nauhakhwanNames',
        'anjumanGroups',
        'repeatWeekly',
      ] as const;

      const cleanupPatch = optionalFieldsToClear.reduce<Record<string, unknown>>(
        (acc, field) => ({
          ...acc,
          ...clearIfPresent(field in baseData && baseData[field] !== undefined, field),
        }),
        {}
      );

      const eventUpdatePayload = {
        ...legacyRepair,
        ...baseData,
        ...cleanupPatch,
      };
      const contactUpdatePayload = {
        contactNumber: cleanContact,
        ownerUid: (typeof existingData.organizerId === 'string' && existingData.organizerId) || resolvedOwnerUid,
        updatedAt: serverTimestamp(),
      };
      const batch = writeBatch(db);
      batch.update(ref, eventUpdatePayload);
      batch.set(contactRef, contactUpdatePayload);
      await batch.commit();
    }

    primePrivateContactCache('event', id, cleanContact);
    return id;
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, `events/${id}`);
  }
}

// ============================================================================
// Business Promotion Management & Payment Subscriptions / Operations
// ============================================================================

export function normalizeCurrencyToInr(amount: number, currency: string = 'INR'): number {
  const val = Number.isFinite(amount) ? amount : 0;
  switch (currency) {
    case 'USD':
      return Math.round(val * 84);
    case 'GBP':
      return Math.round(val * 106);
    case 'CAD':
      return Math.round(val * 61);
    case 'IQD':
      return Math.round(val * 0.064);
    default:
      return Math.round(val);
  }
}

export function subscribeBusinessesAdmin(
  onData: (items: BusinessProfile[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  return subscribeCollectionWithFallback(
    'businesses',
    ADMIN_CACHE_KEYS.businesses,
    INITIAL_BUSINESS_PROFILES,
    onData,
    options
  );
}

export function subscribeBusinessPromotionsAdmin(
  onData: (items: BusinessPromotionListing[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  return subscribeCollectionWithFallback(
    'businessPromotions',
    ADMIN_CACHE_KEYS.businessPromotions,
    buildInitialBusinessPromotions(),
    onData,
    options
  );
}

export function subscribePromotionPlacementsAdmin(
  onData: (items: PromotionPlacementOption[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  return subscribeCollectionWithFallback(
    'promotionPlacements',
    ADMIN_CACHE_KEYS.promotionPlacements,
    INITIAL_BUSINESS_PLACEMENTS,
    (items) => onData([...items].sort((a, b) => a.sortOrder - b.sortOrder)),
    options
  );
}

export function subscribePromotionPackagesAdmin(
  onData: (items: BusinessPromotionPackage[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  return subscribeCollectionWithFallback(
    'promotionPackages',
    ADMIN_CACHE_KEYS.promotionPackages,
    INITIAL_BUSINESS_PACKAGES,
    onData,
    options
  );
}

export function subscribePromotionPricingAdmin(
  onData: (items: BusinessPromotionPricingRule[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  return subscribeCollectionWithFallback(
    'promotionPricing',
    ADMIN_CACHE_KEYS.promotionPricing,
    INITIAL_BUSINESS_PROMOTION_PRICING,
    onData,
    options
  );
}

export function subscribePromotionPaymentsAdmin(
  onData: (items: BusinessPromotionPaymentRecord[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  return subscribeCollectionWithFallback(
    'promotionPayments',
    ADMIN_CACHE_KEYS.promotionPayments,
    buildInitialPromotionPayments(),
    (items) => onData([...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt))),
    options
  );
}

export function subscribeDonationCampaignsAdmin(
  onData: (items: DonationCampaign[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  return subscribeCollectionWithFallback(
    'donationCampaigns',
    ADMIN_CACHE_KEYS.donationCampaigns,
    buildInitialDonationCampaigns(),
    onData,
    options
  );
}

export function subscribeDonationsAdminMerged(
  onData: (items: DonationRecord[]) => void,
  options?: AdminSubscriptionOptions
): Unsubscribe {
  return subscribeCollectionWithFallback(
    'donations',
    ADMIN_CACHE_KEYS.donationsExtended,
    buildInitialDonations(),
    (items) =>
      onData(
        [...items].sort((a, b) =>
          String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
        )
      ),
    options
  );
}

export async function saveBusinessAdmin(
  input: Omit<BusinessProfile, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<BusinessProfile> {
  const id = input.id && input.id.trim() ? input.id.trim() : sanitizeDocId('biz');
  const record: BusinessProfile = {
    ...input,
    id,
    ownerUid: input.ownerUid || auth.currentUser?.uid || `biz_owner_${id}`,
  };
  upsertLocalItem(ADMIN_CACHE_KEYS.businesses, INITIAL_BUSINESS_PROFILES, record);
  try {
    await setDoc(
      doc(db, 'businesses', id),
      {
        ...record,
        updatedAt: serverTimestamp(),
        ...(input.id ? {} : { createdAt: serverTimestamp() }),
      },
      { merge: true }
    );
  } catch (err) {
    if (!isFirestoreQuotaError(err) && !isFirestoreOfflineOrUnavailableError(err)) {
      throw err;
    }
  }
  return record;
}

export async function updateBusinessStatusAdmin(
  business: BusinessProfile,
  status: BusinessStatus
): Promise<BusinessProfile> {
  const updated: BusinessProfile = { ...business, status };
  upsertLocalItem(ADMIN_CACHE_KEYS.businesses, INITIAL_BUSINESS_PROFILES, updated);
  try {
    await setDoc(
      doc(db, 'businesses', business.id),
      { ...updated, updatedAt: serverTimestamp() },
      { merge: true }
    );
  } catch {
    // Cached locally
  }
  return updated;
}

export async function saveBusinessPromotionAdmin(
  input: Omit<BusinessPromotionListing, 'id' | 'createdAt' | 'updatedAt'> & {
    id?: string;
    contactPhone?: string;
  }
): Promise<BusinessPromotionListing> {
  const id = input.id && input.id.trim() ? input.id.trim() : sanitizeDocId('promo');
  const { contactPhone, ...rest } = input;
  const cleanBrand = (rest.businessName || rest.title || '').trim().slice(0, PROMOTION_BRAND_MAX_LEN);
  const cleanTagline = (rest.tagline || '').replace(/\s+/g, ' ').trim().slice(0, PROMOTION_TAGLINE_MAX_LEN);
  const rawLinkTrimmed = (rest.linkUrl || '').trim();
  const safeLink = rawLinkTrimmed ? sanitizeHttpsPromotionUrl(rawLinkTrimmed) : null;
  if (rawLinkTrimmed && !safeLink) {
    throw new Error('Please enter a valid https:// link (website, Instagram, Facebook, or WhatsApp).');
  }
  const cleanPhone = contactPhone ? normalizePhone10Digits(contactPhone) : '';
  if (contactPhone && contactPhone.trim() && !isValidPhone10Digits(cleanPhone)) {
    throw new Error('Please enter a valid 10-digit mobile number.');
  }
  const record: BusinessPromotionListing = {
    ...rest,
    id,
    businessName: cleanBrand || rest.businessName,
    ...(cleanTagline ? { tagline: cleanTagline } : {}),
  };
  if (safeLink) {
    record.linkUrl = safeLink.slice(0, PROMOTION_LINK_MAX_LEN);
  } else {
    delete record.linkUrl;
  }
  upsertLocalItem(ADMIN_CACHE_KEYS.businessPromotions, buildInitialBusinessPromotions(), record);
  try {
    const batch = writeBatch(db);
    const firestorePayload: Record<string, unknown> = {
      ...record,
      updatedAt: serverTimestamp(),
      ...(input.id ? {} : { createdAt: serverTimestamp() }),
    };
    if (!safeLink && input.id) {
      firestorePayload.linkUrl = deleteField();
    }
    // Ensure undefined values never hit Firestore
    for (const key of Object.keys(firestorePayload)) {
      if (firestorePayload[key] === undefined) {
        delete firestorePayload[key];
      }
    }
    batch.set(doc(db, 'businessPromotions', id), firestorePayload, { merge: true });
    if (cleanPhone && isValidPhone10Digits(cleanPhone)) {
      batch.set(
        doc(db, 'businessPromotions', id, 'private', 'contact'),
        {
          contactNumber: cleanPhone,
          ownerUid: record.ownerUid || auth.currentUser?.uid || 'admin',
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
    }
    await batch.commit();
  } catch (err) {
    if (!isFirestoreQuotaError(err) && !isFirestoreOfflineOrUnavailableError(err)) {
      throw err;
    }
  }
  return record;
}

export async function updateBusinessPromotionStatusAdmin(
  promotion: BusinessPromotionListing,
  approvalStatus: PromotionApprovalStatus,
  paymentStatus?: BusinessPromotionListing['paymentStatus']
): Promise<BusinessPromotionListing> {
  const updated: BusinessPromotionListing = {
    ...promotion,
    approvalStatus,
    ...(paymentStatus ? { paymentStatus } : {}),
  };
  upsertLocalItem(ADMIN_CACHE_KEYS.businessPromotions, buildInitialBusinessPromotions(), updated);
  try {
    await setDoc(
      doc(db, 'businessPromotions', promotion.id),
      { ...updated, updatedAt: serverTimestamp() },
      { merge: true }
    );
  } catch {
    // Cached locally
  }
  return updated;
}

export async function savePromotionPlacementAdmin(
  placement: PromotionPlacementOption
): Promise<PromotionPlacementOption> {
  upsertLocalItem(ADMIN_CACHE_KEYS.promotionPlacements, INITIAL_BUSINESS_PLACEMENTS, placement);
  try {
    await setDoc(doc(db, 'promotionPlacements', placement.id), placement, { merge: true });
  } catch {
    // Cached locally
  }
  return placement;
}

export async function savePromotionPackageAdmin(
  pkg: Omit<BusinessPromotionPackage, 'id' | 'updatedAt'> & { id?: string }
): Promise<BusinessPromotionPackage> {
  const id = pkg.id && pkg.id.trim() ? pkg.id.trim() : sanitizeDocId('bpkg');
  const record: BusinessPromotionPackage = { ...pkg, id };
  upsertLocalItem(ADMIN_CACHE_KEYS.promotionPackages, INITIAL_BUSINESS_PACKAGES, record);
  try {
    await setDoc(
      doc(db, 'promotionPackages', id),
      { ...record, updatedAt: serverTimestamp() },
      { merge: true }
    );
  } catch {
    // Cached locally
  }
  return record;
}

export async function savePromotionPricingAdmin(
  rule: BusinessPromotionPricingRule
): Promise<BusinessPromotionPricingRule> {
  upsertLocalItem(ADMIN_CACHE_KEYS.promotionPricing, INITIAL_BUSINESS_PROMOTION_PRICING, rule);
  try {
    await setDoc(
      doc(db, 'promotionPricing', rule.id),
      { ...rule, updatedAt: serverTimestamp() },
      { merge: true }
    );
  } catch {
    // Cached locally
  }
  return rule;
}

export async function recordBusinessPromotionPaymentAdmin(input: {
  business: BusinessProfile;
  promotion: BusinessPromotionListing;
  packageName: string;
  amount: number;
  currency: BusinessPromotionPaymentRecord['currency'];
  paymentMethod: BusinessPromotionPaymentRecord['paymentMethod'];
  paymentGateway: BusinessPromotionPaymentRecord['paymentGateway'];
  transactionRef: string;
  isManualOffline?: boolean;
  offlineReferenceNotes?: string;
  autoActivatePromotion?: boolean;
}): Promise<BusinessPromotionPaymentRecord> {
  const id = sanitizeDocId('bpay');
  const nowIso = new Date().toISOString();
  const paymentDate = nowIso.slice(0, 10);
  const invoiceNumber = `INV-BIZ-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const adminUid = auth.currentUser?.uid || 'admin_session';

  const paymentRecord: BusinessPromotionPaymentRecord = {
    id,
    businessId: input.business.id,
    businessName: input.business.businessName,
    ownerUid: input.business.ownerUid,
    promotionId: input.promotion.id,
    promotionTitle: input.promotion.title,
    packageName: input.packageName,
    amount: Math.max(0, Number(input.amount)),
    gatewayFeeAmount: input.isManualOffline ? 0 : Math.round(Number(input.amount) * 0.02),
    currency: input.currency,
    country: input.business.country,
    paymentDate,
    paymentMethod: input.paymentMethod,
    paymentGateway: input.paymentGateway,
    transactionRef: input.transactionRef.trim(),
    status: 'successful',
    invoiceNumber,
    isManualOffline: Boolean(input.isManualOffline),
    ...(input.offlineReferenceNotes ? { offlineReferenceNotes: input.offlineReferenceNotes.trim() } : {}),
    recordedByAdminUid: adminUid,
    createdAt: nowIso,
  };

  upsertLocalItem(ADMIN_CACHE_KEYS.promotionPayments, buildInitialPromotionPayments(), paymentRecord);

  // Synchronize separate entry into centralized ledger tagged STRICTLY as 'business_promotion'
  const centralTxnId = sanitizeDocId('txn');
  const centralTxn: PaymentTransactionRecord = {
    id: centralTxnId,
    transactionRef: paymentRecord.transactionRef,
    invoiceNumber: paymentRecord.invoiceNumber,
    paymentType: 'business_promotion',
    userId: input.business.ownerUid,
    userName: input.business.businessName,
    userEmail: input.business.email,
    eventId: input.promotion.id,
    eventTitle: input.promotion.title,
    categoryName: input.business.category,
    businessId: input.business.id,
    businessName: input.business.businessName,
    promotionId: input.promotion.id,
    relatedEntityLabel: `${input.packageName} (${input.promotion.durationDays}d)`,
    listingDurationDays: input.promotion.durationDays,
    listingExpiryDate: input.promotion.endDate,
    country: input.business.country,
    city: input.business.city,
    amount: paymentRecord.amount,
    taxAmount: 0,
    gatewayFeeAmount: paymentRecord.gatewayFeeAmount || 0,
    currency: paymentRecord.currency,
    paymentGateway: paymentRecord.paymentGateway,
    paymentMethod: paymentRecord.paymentMethod,
    status: 'successful',
    isManualOffline: paymentRecord.isManualOffline,
    ...(paymentRecord.offlineReferenceNotes ? { offlineReferenceNotes: paymentRecord.offlineReferenceNotes } : {}),
    recordedByAdminUid: adminUid,
    createdAt: nowIso,
  };
  upsertLocalItem(ADMIN_CACHE_KEYS.transactions, buildInitialTransactions(), centralTxn);

  // Automatic promotion activation upon verified payment
  if (input.autoActivatePromotion !== false) {
    const activatedPromo: BusinessPromotionListing = {
      ...input.promotion,
      paymentStatus: 'paid',
      approvalStatus: 'active',
      paymentId: id,
    };
    upsertLocalItem(
      ADMIN_CACHE_KEYS.businessPromotions,
      buildInitialBusinessPromotions(),
      activatedPromo
    );
    try {
      await setDoc(
        doc(db, 'businessPromotions', activatedPromo.id),
        { ...activatedPromo, updatedAt: serverTimestamp() },
        { merge: true }
      );
    } catch {
      // Cached locally
    }
  }

  try {
    await setDoc(doc(db, 'promotionPayments', id), paymentRecord);
    await setDoc(doc(db, 'transactions', centralTxnId), centralTxn);
  } catch {
    // Cached locally
  }

  return paymentRecord;
}

export async function saveDonationCampaignAdmin(
  input: Omit<DonationCampaign, 'id' | 'createdAt'> & { id?: string }
): Promise<DonationCampaign> {
  const id = input.id && input.id.trim() ? input.id.trim() : sanitizeDocId('dcamp');
  const record: DonationCampaign = { ...input, id };
  upsertLocalItem(ADMIN_CACHE_KEYS.donationCampaigns, buildInitialDonationCampaigns(), record);
  try {
    await setDoc(
      doc(db, 'donationCampaigns', id),
      { ...record, ...(input.id ? {} : { createdAt: serverTimestamp() }) },
      { merge: true }
    );
  } catch {
    // Cached locally
  }
  return record;
}

export async function saveDonationRecordAdmin(
  input: Omit<DonationRecord, 'id' | 'receiptNumber' | 'createdAt'> & { id?: string }
): Promise<DonationRecord> {
  const id = input.id && input.id.trim() ? input.id.trim() : sanitizeDocId('don');
  const nowIso = new Date().toISOString();
  const receiptNumber = `RCPT-DON-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
  const currency = input.currency || 'INR';
  const rawAmount = input.amount ?? input.amountInr;
  const amountInr = currency === 'INR' ? Math.round(rawAmount) : normalizeCurrencyToInr(rawAmount, currency);

  const record: DonationRecord = {
    ...input,
    id,
    donorUid: input.donorUid || auth.currentUser?.uid || `donor_${id}`,
    donorName: input.isAnonymous ? 'Anonymous Donor' : input.donorName,
    amount: rawAmount,
    amountInr: Math.max(10, amountInr),
    currency,
    receiptNumber,
    gatewayFeeAmount:
      input.paymentGateway === 'manual_offline' ? 0 : Math.round(rawAmount * 0.02),
    createdAt: nowIso,
  };

  upsertLocalItem(ADMIN_CACHE_KEYS.donationsExtended, buildInitialDonations(), record);

  // Sync strictly tagged community_donation entry into consolidated transactions view
  const centralTxnId = sanitizeDocId('txn');
  const centralTxn: PaymentTransactionRecord = {
    id: centralTxnId,
    transactionRef: record.referenceNumber,
    invoiceNumber: receiptNumber,
    paymentType: 'community_donation',
    userId: record.donorUid,
    userName: record.donorName,
    ...(record.donorEmail ? { userEmail: record.donorEmail } : {}),
    eventId: record.campaignId || record.associatedEventId || id,
    eventTitle: record.campaignTitle || record.associatedEventTitle || 'Community Donation',
    categoryName: 'Community Donation',
    ...(record.campaignId ? { campaignId: record.campaignId } : {}),
    relatedEntityLabel: record.purpose.replace('_', ' '),
    country: record.country || 'India',
    city: record.city || 'Mumbai',
    amount: rawAmount,
    taxAmount: 0,
    gatewayFeeAmount: 0,
    currency,
    paymentGateway: record.paymentGateway || 'manual_offline',
    paymentMethod: record.paymentMethod,
    status: record.status === 'completed' ? 'successful' : record.status === 'refunded' ? 'refunded' : 'pending',
    isManualOffline: true,
    createdAt: nowIso,
  };
  upsertLocalItem(ADMIN_CACHE_KEYS.transactions, buildInitialTransactions(), centralTxn);

  // Increment campaign total if linked
  if (record.campaignId && record.status === 'completed') {
    const existingCampaigns = readCache<DonationCampaign[]>(
      ADMIN_CACHE_KEYS.donationCampaigns,
      buildInitialDonationCampaigns()
    );
    const targetCamp = existingCampaigns.find((c) => c.id === record.campaignId);
    if (targetCamp) {
      const updatedCamp: DonationCampaign = {
        ...targetCamp,
        raisedAmount: targetCamp.raisedAmount + rawAmount,
      };
      upsertLocalItem(
        ADMIN_CACHE_KEYS.donationCampaigns,
        buildInitialDonationCampaigns(),
        updatedCamp
      );
      try {
        await setDoc(doc(db, 'donationCampaigns', updatedCamp.id), updatedCamp, { merge: true });
      } catch {
        // Cached locally
      }
    }
  }

  try {
    await setDoc(doc(db, 'donations', id), { ...record, createdAt: serverTimestamp() });
    await setDoc(doc(db, 'transactions', centralTxnId), centralTxn);
  } catch {
    // Cached locally
  }
  return record;
}

export async function refundDonationAdmin(
  donation: DonationRecord,
  refundReason: string
): Promise<DonationRecord> {
  const nowIso = new Date().toISOString();
  const updated: DonationRecord = {
    ...donation,
    status: 'refunded',
    refundReason: refundReason.trim(),
    refundedAt: nowIso,
  };
  upsertLocalItem(ADMIN_CACHE_KEYS.donationsExtended, buildInitialDonations(), updated);
  try {
    await setDoc(
      doc(db, 'donations', donation.id),
      { status: 'refunded', refundReason: refundReason.trim(), refundedAt: nowIso },
      { merge: true }
    );
  } catch {
    // Cached locally
  }
  return updated;
}

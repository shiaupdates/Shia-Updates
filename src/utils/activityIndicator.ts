import type { CommunityEvent, CommunityNotification, InteqalAnnouncement } from '../types';

export type ActivityDotColor = 'red' | 'maroon' | 'green';

export interface ActivityIndicatorState {
  color: ActivityDotColor | null;
  showRejectedText: boolean;
  currentKeys: string[];
}

const STORAGE_PREFIX = 'shia_updates_seen_activity_v1_';

function storageKeyForUid(uid?: string | null): string {
  return `${STORAGE_PREFIX}${uid && uid.trim() ? uid.trim() : 'guest'}`;
}

export function getSeenActivityKeys(uid?: string | null): Set<string> {
  if (typeof window === 'undefined') return new Set();
  try {
    const raw = localStorage.getItem(storageKeyForUid(uid));
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((v): v is string => typeof v === 'string'));
    }
    return new Set();
  } catch {
    return new Set();
  }
}

export function markActivityKeysSeen(uid: string | null | undefined, keys: string[]): Set<string> {
  const existing = getSeenActivityKeys(uid);
  for (const key of keys) {
    if (key) existing.add(key);
  }
  if (typeof window !== 'undefined') {
    try {
      const compact = Array.from(existing).slice(-250);
      localStorage.setItem(storageKeyForUid(uid), JSON.stringify(compact));
    } catch {
      // Ignore storage quota errors
    }
  }
  return existing;
}

export function classifyNotificationColor(n: CommunityNotification): ActivityDotColor {
  if (n.type === 'reminder') return 'maroon';
  if (n.type === 'contact_request') return 'green';
  const haystack = `${n.title || ''} ${n.message || ''}`.toLowerCase();
  if (haystack.includes('reject') || haystack.includes('cancellation') || n.type === 'cancellation') {
    return 'red';
  }
  if (haystack.includes('approv') || haystack.includes('live')) {
    return 'green';
  }
  return 'green';
}

export function computeActivityIndicator(params: {
  isSignedIn: boolean;
  notifications: CommunityNotification[];
  readNotificationIds: Set<string>;
  organizerEvents: CommunityEvent[];
  userInteqalAnnouncements: InteqalAnnouncement[];
  pendingIncomingRequestIds?: string[];
  seenKeys: Set<string>;
}): ActivityIndicatorState {
  const {
    isSignedIn,
    notifications,
    readNotificationIds,
    organizerEvents,
    userInteqalAnnouncements,
    pendingIncomingRequestIds = [],
    seenKeys,
  } = params;

  let hasRejected = false;
  let hasReminder = false;
  let hasApproved = false;
  const currentKeys: string[] = [];

  for (const n of notifications) {
    if (readNotificationIds.has(n.id)) continue;
    const key = `notif:${n.id}`;
    currentKeys.push(key);
    if (seenKeys.has(key)) continue;

    const kind = classifyNotificationColor(n);
    if (kind === 'red') hasRejected = true;
    else if (kind === 'maroon') hasReminder = true;
    else hasApproved = true;
  }

  if (isSignedIn) {
    for (const reqId of pendingIncomingRequestIds) {
      const key = `crq:${reqId}`;
      currentKeys.push(key);
      if (!seenKeys.has(key)) hasApproved = true;
    }

    for (const ev of organizerEvents) {
      if (ev.status === 'draft') continue;
      if (ev.moderationStatus === 'rejected') {
        const key = `ev:${ev.id}:rejected:${ev.rejectionReason || ''}`;
        currentKeys.push(key);
        if (!seenKeys.has(key)) hasRejected = true;
      } else if (ev.moderationStatus === 'approved') {
        const key = `ev:${ev.id}:approved`;
        currentKeys.push(key);
        if (!seenKeys.has(key)) hasApproved = true;
      }
    }

    for (const item of userInteqalAnnouncements) {
      if (item.status === 'rejected' || item.moderationStatus === 'rejected') {
        const key = `inteqal:${item.id}:rejected:${item.rejectionReason || ''}`;
        currentKeys.push(key);
        if (!seenKeys.has(key)) hasRejected = true;
      } else if (item.status === 'published' || item.moderationStatus === 'approved') {
        const key = `inteqal:${item.id}:approved`;
        currentKeys.push(key);
        if (!seenKeys.has(key)) hasApproved = true;
      }
    }
  }

  if (hasRejected) {
    return { color: 'red', showRejectedText: true, currentKeys };
  }
  if (hasReminder) {
    return { color: 'maroon', showRejectedText: false, currentKeys };
  }
  if (hasApproved) {
    return { color: 'green', showRejectedText: false, currentKeys };
  }

  return { color: null, showRejectedText: false, currentKeys };
}

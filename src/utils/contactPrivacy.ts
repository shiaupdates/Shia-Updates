import type {
  AttendanceStatus,
  CommunityEvent,
  ContactVisibility,
  InteqalAnnouncement,
  LanguageCode,
} from '../types';
import { getTranslations } from '../i18n/translations';

export const CONTACT_VISIBILITY_OPTIONS: readonly ContactVisibility[] = [
  'hidden',
  'yes_attendees',
  'public',
] as const;

export function normalizeContactVisibility(
  source?: { contactVisibility?: ContactVisibility | null } | null
): ContactVisibility {
  const val = source?.contactVisibility;
  if (val === 'public' || val === 'yes_attendees' || val === 'hidden') {
    return val;
  }
  return 'hidden';
}

export function getContactVisibilityLabel(
  visibility: ContactVisibility,
  lang: LanguageCode = 'en'
): string {
  const t = getTranslations(lang);
  if (visibility === 'public') {
    return t.contactPrivacy.publicLabel;
  }
  if (visibility === 'yes_attendees') {
    return t.contactPrivacy.yesAttendeesLabel;
  }
  return t.contactPrivacy.hiddenLabel;
}

export function canViewerAccessPrivateContact(params: {
  visibility: ContactVisibility;
  isOwner: boolean;
  isAdmin: boolean;
  isSignedIn: boolean;
  userRsvp?: AttendanceStatus | null;
  targetType: 'event' | 'inteqal';
}): boolean {
  if (params.isOwner || params.isAdmin) return true;
  if (!params.isSignedIn) return false;
  if (params.visibility === 'public') return true;
  if (params.visibility === 'yes_attendees') {
    return params.targetType === 'event' && params.userRsvp === 'yes';
  }
  return false;
}

export function isLegacyContactUnmigratedEvent(ev: CommunityEvent): boolean {
  return Boolean(
    (typeof ev.contactNumber === 'string' && ev.contactNumber.trim().length > 0) ||
      !ev.contactVisibility
  );
}

export function isLegacyContactUnmigratedInteqal(item: InteqalAnnouncement): boolean {
  return Boolean(
    (typeof item.applicantContact === 'string' && item.applicantContact.trim().length > 0) ||
      !item.contactVisibility
  );
}

const NOTICE_SEEN_PREFIX = 'shia_events_contact_privacy_notice_seen_v1_';
const NOTICE_PENDING_PREFIX = 'shia_events_contact_privacy_notice_pending_v1_';

export function hasSeenContactPrivacyNotice(uid?: string | null): boolean {
  if (!uid || typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(`${NOTICE_SEEN_PREFIX}${uid}`) === '1';
  } catch {
    return false;
  }
}

export function markContactPrivacyNoticeSeen(uid?: string | null): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${NOTICE_SEEN_PREFIX}${uid}`, '1');
    window.localStorage.removeItem(`${NOTICE_PENDING_PREFIX}${uid}`);
  } catch {
    // ignore storage errors
  }
}

export function setContactPrivacyNoticePending(uid?: string | null): void {
  if (!uid || typeof window === 'undefined') return;
  try {
    if (window.localStorage.getItem(`${NOTICE_SEEN_PREFIX}${uid}`) === '1') return;
    window.localStorage.setItem(`${NOTICE_PENDING_PREFIX}${uid}`, '1');
  } catch {
    // ignore
  }
}

export function isContactPrivacyNoticePending(uid?: string | null): boolean {
  if (!uid || typeof window === 'undefined') return false;
  try {
    if (window.localStorage.getItem(`${NOTICE_SEEN_PREFIX}${uid}`) === '1') return false;
    return window.localStorage.getItem(`${NOTICE_PENDING_PREFIX}${uid}`) === '1';
  } catch {
    return false;
  }
}

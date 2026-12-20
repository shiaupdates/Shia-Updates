export type DetailKind = 'event' | 'inteqal' | 'banner';

export interface DetailRoute {
  kind: DetailKind;
  id: string;
}

export const CREATE_EVENT_PATH = '/create-event';
export const PROMOTE_BUSINESS_PATH = '/promote-business';
export const SUPPORT_COMMUNITY_PATH = '/support-community';

export function buildCreateEventPath(): string {
  return CREATE_EVENT_PATH;
}

export function isCreateEventPath(pathname: string): boolean {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  return cleanPath === CREATE_EVENT_PATH;
}

export function buildPromoteBusinessPath(): string {
  return PROMOTE_BUSINESS_PATH;
}

export function isPromoteBusinessPath(pathname: string): boolean {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  return cleanPath === PROMOTE_BUSINESS_PATH;
}

export function buildSupportCommunityPath(): string {
  return SUPPORT_COMMUNITY_PATH;
}

export function isSupportCommunityPath(pathname: string): boolean {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  return cleanPath === SUPPORT_COMMUNITY_PATH;
}

export function buildEditEventPath(id: string): string {
  return `/events/${encodeURIComponent(id)}/edit`;
}

export function parseEditEventIdFromPath(pathname: string): string | null {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  const match = /^\/events\/([^/]+)\/edit$/.exec(cleanPath);
  if (!match?.[1]) return null;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export function buildDetailPath(kind: DetailKind, id: string): string {
  const safeId = encodeURIComponent(id);
  if (kind === 'inteqal') return `/inteqal/${safeId}`;
  if (kind === 'banner') return `/banners/${safeId}`;
  return `/events/${safeId}`;
}

export function buildAbsoluteDetailUrl(kind: DetailKind, id: string): string {
  const path = buildDetailPath(kind, id);
  if (typeof window === 'undefined') return path;
  return `${window.location.origin}${path}`;
}

export function parseDetailRouteFromLocation(
  pathname: string,
  search: string
): DetailRoute | null {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';

  const eventMatch = /^\/events\/([^/]+)$/.exec(cleanPath);
  if (eventMatch?.[1]) {
    try {
      return { kind: 'event', id: decodeURIComponent(eventMatch[1]) };
    } catch {
      return { kind: 'event', id: eventMatch[1] };
    }
  }

  const inteqalMatch = /^\/inteqal\/([^/]+)$/.exec(cleanPath);
  if (inteqalMatch?.[1]) {
    try {
      return { kind: 'inteqal', id: decodeURIComponent(inteqalMatch[1]) };
    } catch {
      return { kind: 'inteqal', id: inteqalMatch[1] };
    }
  }

  const bannerMatch = /^\/banners\/([^/]+)$/.exec(cleanPath);
  if (bannerMatch?.[1]) {
    try {
      return { kind: 'banner', id: decodeURIComponent(bannerMatch[1]) };
    } catch {
      return { kind: 'banner', id: bannerMatch[1] };
    }
  }

  // Backward-compatible support for legacy query-string deep links (?event=, ?inteqal=, ?banner=)
  try {
    const params = new URLSearchParams(search || '');
    const qEvent = params.get('event');
    if (qEvent) return { kind: 'event', id: qEvent };
    const qInteqal = params.get('inteqal');
    if (qInteqal) return { kind: 'inteqal', id: qInteqal };
    const qBanner = params.get('banner');
    if (qBanner) return { kind: 'banner', id: qBanner };
  } catch {
    // Ignore malformed query strings
  }

  return null;
}

export function parsePrivateInviteTokenFromLocation(
  pathname: string,
  search: string
): string | null {
  const cleanPath = (pathname || '/').replace(/\/+$/, '') || '/';
  const inviteMatch = /^\/invite\/([^/]+)$/.exec(cleanPath);
  if (inviteMatch?.[1]) {
    try {
      const decoded = decodeURIComponent(inviteMatch[1]).trim();
      return decoded || null;
    } catch {
      return inviteMatch[1].trim() || null;
    }
  }

  try {
    const params = new URLSearchParams(search || '');
    const qInvite = params.get('invite');
    if (qInvite?.trim()) return qInvite.trim();
  } catch {
    // Ignore malformed query strings
  }

  return null;
}


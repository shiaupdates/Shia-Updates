import type { CommunityEvent, LanguageCode } from '../types';
import { getTranslations, interpolate } from '../i18n/translations';

const TOKEN_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-';

export function isPrivateEvent(event?: Pick<CommunityEvent, 'visibility'> | null): boolean {
  return event?.visibility === 'private';
}

export function generatePrivateInviteToken(length = 28): string {
  const safeLength = Math.max(24, Math.min(32, length));
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(safeLength);
    crypto.getRandomValues(bytes);
    let out = '';
    for (let i = 0; i < safeLength; i += 1) {
      out += TOKEN_ALPHABET[bytes[i] % TOKEN_ALPHABET.length];
    }
    return out;
  }
  let fallback = '';
  for (let i = 0; i < safeLength; i += 1) {
    fallback += TOKEN_ALPHABET[Math.floor(Math.random() * TOKEN_ALPHABET.length)];
  }
  return fallback;
}

export function buildPrivateInvitePath(token: string): string {
  return `/invite/${encodeURIComponent(token.trim())}`;
}

export function buildPrivateInviteUrl(token: string): string {
  const path = buildPrivateInvitePath(token);
  if (typeof window === 'undefined') return path;
  return `${window.location.origin}${path}`;
}

export function buildPrivateInviteShareText(params: {
  organizerName?: string;
  eventTitle: string;
  inviteUrl: string;
  dateLine?: string;
  timeLine?: string;
  locationLine?: string;
  lang?: LanguageCode;
}): string {
  const inviter = (params.organizerName || 'Organizer').trim() || 'Organizer';
  const t = getTranslations(params.lang);
  const lines = [
    interpolate(t.privateInvite.inviteGreeting, { name: inviter }),
    params.eventTitle.trim(),
    ...(params.dateLine ? [`Date: ${params.dateLine}`] : []),
    ...(params.timeLine ? [`Time: ${params.timeLine}`] : []),
    ...(params.locationLine ? [`Place: ${params.locationLine}`] : []),
    params.inviteUrl,
  ];
  return lines.join('\n');
}

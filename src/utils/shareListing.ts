import type {
  CommunityEvent,
  HijriMonthStartRecord,
  InteqalAnnouncement,
  LanguageCode,
} from '../types';
import { formatReadableDate, formatTime12h } from './formatters';
import { formatIndianHijriDateLabel } from './indianShiaHijri';
import { buildAbsoluteDetailUrl } from './routing';
import { buildPrivateInviteShareText, buildPrivateInviteUrl } from './privateInvite';
import { getEventSubcategoryLabel } from './categoryMigration';
import {
  extractEventDeceasedInfo,
  formatFatehaShareText,
  formatInteqalShareText,
  isFatehaCategoryEvent,
  resolveEventCardImage,
  resolveInteqalCardImage,
} from './deceasedPerson';

export interface ListingSharePayload {
  title: string;
  text: string;
  url: string;
  imageSrc?: string;
  fileName: string;
}

export function buildWhatsAppShareHref(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

export function buildEventSharePayload(
  event: CommunityEvent,
  lang: LanguageCode,
  hijriMonthStarts: HijriMonthStartRecord[] = []
): ListingSharePayload {
  const isFateha = isFatehaCategoryEvent(event);
  const targetDate = isFateha && event.expiredDate ? event.expiredDate : event.eventDate;
  const engDate = formatReadableDate(targetDate, lang);
  const hijriDate = formatIndianHijriDateLabel(targetDate, hijriMonthStarts, lang);
  const dateWithEnd =
    !isFateha && event.endDate && event.endDate !== event.eventDate
      ? `${engDate} – ${formatReadableDate(event.endDate, lang)}`
      : engDate;
  const dateLine = hijriDate ? `${dateWithEnd} (${hijriDate})` : dateWithEnd;

  const timeLine = event.startTime
    ? event.endTime
      ? `${formatTime12h(event.startTime)} – ${formatTime12h(event.endTime)}`
      : formatTime12h(event.startTime)
    : '';

  const locationLine = [event.venueName?.trim(), event.city?.trim()].filter(Boolean).join(', ');
  const isPrivate = event.visibility === 'private';
  const shareUrl =
    isPrivate && event.privateToken
      ? buildPrivateInviteUrl(event.privateToken)
      : buildAbsoluteDetailUrl('event', event.id);
  const { detailSrc, cardSrc } = resolveEventCardImage(event);
  const imageSrc = detailSrc || cardSrc;

  if (isPrivate) {
    const inviterName = event.organizerName?.trim() || 'Organizer';
    const text = buildPrivateInviteShareText({
      organizerName: inviterName,
      eventTitle: event.title,
      inviteUrl: shareUrl,
      dateLine,
      timeLine: timeLine || undefined,
      locationLine: locationLine || undefined,
    });
    return {
      title: `🔒 Khaas Dawat: ${event.title}`,
      text,
      url: shareUrl,
      imageSrc,
      fileName: `shia-updates-invite-${event.id}`,
    };
  }

  if (isFateha) {
    const deceasedInfo = extractEventDeceasedInfo(event, lang);
    const subType = getEventSubcategoryLabel(event) || 'Esal E Sawab';
    const title = `${subType}: ${deceasedInfo.name || event.title}`;
    const text = formatFatehaShareText({
      event,
      formattedDate: dateLine,
      formattedTime: timeLine || undefined,
      shareUrl,
    });
    return {
      title,
      text,
      url: shareUrl,
      imageSrc,
      fileName: `shia-updates-${event.id}`,
    };
  }

  const lines = [
    event.title,
    `Date: ${dateLine}`,
    ...(timeLine ? [`Time: ${timeLine}`] : []),
    ...(locationLine ? [`Place: ${locationLine}`] : []),
    shareUrl,
  ];

  return {
    title: event.title,
    text: lines.join('\n'),
    url: shareUrl,
    imageSrc,
    fileName: `shia-updates-${event.id}`,
  };
}

export function buildInteqalSharePayload(
  item: InteqalAnnouncement,
  lang: LanguageCode,
  hijriMonthStarts: HijriMonthStartRecord[] = []
): ListingSharePayload {
  const engDate = formatReadableDate(item.burialDate, lang);
  const hijriDate = formatIndianHijriDateLabel(item.burialDate, hijriMonthStarts, lang);
  const formattedBurialDate = hijriDate ? `${engDate} (${hijriDate})` : engDate;
  const formattedTime = item.burialTime
    ? item.burialTime.includes(':')
      ? formatTime12h(item.burialTime)
      : item.burialTime
    : '';
  const shareUrl = buildAbsoluteDetailUrl('inteqal', item.id);
  const text = formatInteqalShareText({
    item,
    formattedJanazaTime: formattedTime || item.burialTime || '',
    formattedBurialDate,
    shareUrl,
  });
  const { detailSrc, cardSrc } = resolveInteqalCardImage(item);

  return {
    title: `${item.deceasedName} — Namaz-e-Janaza`,
    text,
    url: shareUrl,
    imageSrc: detailSrc || cardSrc,
    fileName: `shia-updates-inteqal-${item.id}`,
  };
}

function extensionForMime(mime: string): string {
  if (mime.includes('webp')) return 'webp';
  if (mime.includes('png')) return 'png';
  return 'jpg';
}

async function resolveShareImageFile(
  imageSrc: string,
  fileName: string
): Promise<File | null> {
  const trimmed = imageSrc.trim();
  if (!trimmed) return null;

  try {
    let blob: Blob;
    if (trimmed.startsWith('data:')) {
      const commaIdx = trimmed.indexOf(',');
      if (commaIdx === -1) return null;
      const meta = trimmed.slice(5, commaIdx);
      const mimeMatch = /^([^;]+)/.exec(meta);
      const mime = mimeMatch ? mimeMatch[1] : 'image/webp';
      const isBase64 = /;base64/i.test(meta);
      const payload = trimmed.slice(commaIdx + 1);
      if (isBase64) {
        const binary = atob(payload);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i += 1) {
          bytes[i] = binary.charCodeAt(i);
        }
        blob = new Blob([bytes], { type: mime });
      } else {
        blob = new Blob([decodeURIComponent(payload)], { type: mime });
      }
    } else {
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 3000);
      try {
        const res = await fetch(trimmed, {
          mode: 'cors',
          signal: controller.signal,
        });
        if (!res.ok) return null;
        blob = await res.blob();
      } finally {
        window.clearTimeout(timer);
      }
    }

    if (!blob || blob.size === 0) return null;
    const mime = blob.type && blob.type.startsWith('image/') ? blob.type : 'image/webp';
    const ext = extensionForMime(mime);
    const safeBase = fileName.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'shia-updates';
    return new File([blob], `${safeBase}.${ext}`, { type: mime });
  } catch {
    return null;
  }
}

export async function copyShareText(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export async function shareListingWithPhoto(params: {
  payload: ListingSharePayload;
  onCopied?: () => void;
}): Promise<'shared_photo' | 'shared_text' | 'copied' | 'cancelled'> {
  const { payload, onCopied } = params;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    if (payload.imageSrc) {
      const file = await resolveShareImageFile(payload.imageSrc, payload.fileName);
      if (file && typeof navigator.canShare === 'function') {
        try {
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: payload.title,
              text: payload.text,
              files: [file],
            });
            return 'shared_photo';
          }
        } catch (err) {
          if ((err as { name?: string })?.name === 'AbortError') {
            return 'cancelled';
          }
          // Fall through to text + URL Web Share
        }
      }
    }

    try {
      await navigator.share({
        title: payload.title,
        text: payload.text,
        url: payload.url,
      });
      return 'shared_text';
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') {
        return 'cancelled';
      }
    }
  }

  const copied = await copyShareText(payload.text);
  if (copied) {
    onCopied?.();
  }
  return 'copied';
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function saveInteqalImage(
  item: InteqalAnnouncement
): Promise<'downloaded' | 'unavailable'> {
  const { detailSrc, cardSrc } = resolveInteqalCardImage(item);
  const imageSrc = (detailSrc || cardSrc || '').trim();
  const safeBase =
    item.deceasedName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) ||
    'inteqal';

  if (imageSrc) {
    const file = await resolveShareImageFile(imageSrc, `inteqal-${safeBase}`);
    if (file) {
      triggerBlobDownload(file, file.name);
      return 'downloaded';
    }
  }

  // Fallback: render a clean, sober Inteqal notice card (no phone number)
  if (typeof document === 'undefined') return 'unavailable';
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1200;
    const ctx = canvas.getContext('2d');
    if (!ctx) return 'unavailable';

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = '#1F2937';
    ctx.fillRect(0, 0, canvas.width, 140);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ', canvas.width / 2, 86);

    ctx.fillStyle = '#111827';
    ctx.font = '700 48px sans-serif';
    ctx.fillText(item.deceasedName || 'Inteqal', canvas.width / 2, 420, 780);

    if (item.fatherName) {
      ctx.fillStyle = '#475569';
      ctx.font = '500 32px sans-serif';
      ctx.fillText(item.fatherName, canvas.width / 2, 480, 780);
    }

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(120, 560);
    ctx.lineTo(780, 560);
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.font = '600 30px sans-serif';
    let y = 650;
    if (item.burialDate) {
      ctx.fillText(`Tadfeen Date: ${formatReadableDate(item.burialDate, 'en')}`, canvas.width / 2, y, 760);
      y += 64;
    }
    if (item.burialTime) {
      ctx.fillText(`Time: ${formatTime12h(item.burialTime)}`, canvas.width / 2, y, 760);
      y += 64;
    }
    const place = [item.graveyardName, item.city].filter(Boolean).join(', ');
    if (place) {
      ctx.fillText(place, canvas.width / 2, y, 760);
      y += 64;
    }

    ctx.fillStyle = '#1F2937';
    ctx.fillRect(0, canvas.height - 96, canvas.width, 96);
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '500 24px sans-serif';
    ctx.fillText('Shia Updates — Namaz-e-Wehshat aur Surah Fatiha ki guzarish', canvas.width / 2, canvas.height - 38);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (!blob) return 'unavailable';
    triggerBlobDownload(blob, `inteqal-${safeBase}.png`);
    return 'downloaded';
  } catch {
    return 'unavailable';
  }
}

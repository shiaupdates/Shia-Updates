import type {
  CommunityEvent,
  HijriMonthStartRecord,
  InteqalAnnouncement,
  LanguageCode,
} from '../types';
import { getTranslations } from '../i18n/translations';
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
import { THEME_COLORS } from '../theme/designTokens';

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
    const t = getTranslations(lang);
    const text = buildPrivateInviteShareText({
      organizerName: inviterName,
      eventTitle: event.title,
      inviteUrl: shareUrl,
      dateLine,
      timeLine: timeLine || undefined,
      locationLine: locationLine || undefined,
      lang,
    });
    return {
      title: `🔒 ${t.commonMisc.sharePrivatePrefix}: ${event.title}`,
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
    lang,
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

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawWrappedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  startY: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 4
): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return startY;
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);

  const visibleLines = maxLines > 0 ? lines.slice(0, maxLines) : lines;
  let y = startY;
  for (const line of visibleLines) {
    ctx.fillText(line, centerX, y, maxWidth);
    y += lineHeight;
  }
  return y;
}

function drawImageCoverTop(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
): void {
  const sw = img.naturalWidth || img.width;
  const sh = img.naturalHeight || img.height;
  if (!sw || !sh) return;
  const srcRatio = sw / sh;
  const dstRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sWidth = sw;
  let sHeight = sh;

  if (srcRatio > dstRatio) {
    // Wider source: crop sides symmetrically, keep full height
    sWidth = sh * dstRatio;
    sx = (sw - sWidth) / 2;
  } else {
    // Taller source: anchor to top center so face is never cropped
    sHeight = sw / dstRatio;
    sy = 0;
  }
  ctx.drawImage(img, sx, sy, sWidth, sHeight, dx, dy, dw, dh);
}

async function loadImageFromFile(file: File): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(null);
    };
    img.src = objectUrl;
  });
}

export async function saveInteqalImage(
  item: InteqalAnnouncement
): Promise<'downloaded' | 'unavailable'> {
  const { detailSrc, cardSrc } = resolveInteqalCardImage(item);
  const imageSrc = (detailSrc || cardSrc || '').trim();
  const safeBase =
    item.deceasedName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) ||
    'inteqal';

  if (typeof document === 'undefined') return 'unavailable';

  let photoFile: File | null = null;
  let photoImg: HTMLImageElement | null = null;
  if (imageSrc) {
    photoFile = await resolveShareImageFile(imageSrc, `inteqal-${safeBase}`);
    if (photoFile) {
      photoImg = await loadImageFromFile(photoFile);
    }
  }

  try {
    // Story-friendly portrait canvas: prominent 3:4 photo + full wrapped name (no phone number)
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1620;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      if (photoFile) {
        triggerBlobDownload(photoFile, photoFile.name);
        return 'downloaded';
      }
      return 'unavailable';
    }

    ctx.fillStyle = THEME_COLORS.mourningSurface;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Top Arabic Dua Header Strip
    ctx.fillStyle = THEME_COLORS.mourning;
    ctx.fillRect(0, 0, canvas.width, 148);
    ctx.fillStyle = THEME_COLORS.mourningLine;
    ctx.font = '600 38px "Noto Kufi Arabic", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ', canvas.width / 2, 92);

    // Prominent 3:4 Portrait Photo
    const photoW = 510;
    const photoH = 680; // exact 3:4
    const photoX = (canvas.width - photoW) / 2;
    const photoY = 200;

    ctx.save();
    drawRoundedRectPath(ctx, photoX, photoY, photoW, photoH, 28);
    ctx.clip();
    if (photoImg) {
      drawImageCoverTop(ctx, photoImg, photoX, photoY, photoW, photoH);
    } else {
      ctx.fillStyle = THEME_COLORS.mourningTint;
      ctx.fillRect(photoX, photoY, photoW, photoH);
      ctx.strokeStyle = THEME_COLORS.mourningLine;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    drawRoundedRectPath(ctx, photoX, photoY, photoW, photoH, 28);
    ctx.strokeStyle = THEME_COLORS.mourningBorder;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // Full Deceased Name (wrapping allowed)
    let y = photoY + photoH + 86;
    ctx.fillStyle = THEME_COLORS.mourningDeep;
    ctx.font = '700 54px sans-serif';
    y = drawWrappedText(ctx, item.deceasedName || 'Inteqal', canvas.width / 2, y, 920, 68, 4);

    if (item.fatherName) {
      const relation = item.gender === 'female' ? 'D/o' : 'S/o';
      ctx.fillStyle = THEME_COLORS.mourningMuted;
      ctx.font = '400 34px sans-serif';
      y = drawWrappedText(
        ctx,
        `${relation} ${item.fatherName}`,
        canvas.width / 2,
        y + 8,
        900,
        46,
        2
      );
    }

    if (item.age) {
      const ageClean = String(item.age).trim();
      const ageText = /^\d+$/.test(ageClean) ? `${ageClean} Years` : ageClean;
      ctx.fillStyle = THEME_COLORS.mourningMuted;
      ctx.font = '400 30px sans-serif';
      ctx.fillText(ageText, canvas.width / 2, y + 6, 900);
      y += 46;
    }

    y += 18;
    ctx.strokeStyle = THEME_COLORS.mourningLine;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(140, y);
    ctx.lineTo(940, y);
    ctx.stroke();
    y += 66;

    ctx.fillStyle = THEME_COLORS.mourningInk;
    ctx.font = '500 32px sans-serif';
    if (item.burialDate) {
      ctx.fillText(`Burial / Janaza: ${formatReadableDate(item.burialDate, 'en')}`, canvas.width / 2, y, 920);
      y += 56;
    }
    if (item.burialTime) {
      ctx.fillText(`Time: ${formatTime12h(item.burialTime)}`, canvas.width / 2, y, 920);
      y += 56;
    }
    const place = [item.graveyardName, item.city].filter(Boolean).join(', ');
    if (place) {
      drawWrappedText(ctx, place, canvas.width / 2, y, 920, 44, 2);
    }

    // Bottom Strip
    ctx.fillStyle = THEME_COLORS.mourning;
    ctx.fillRect(0, canvas.height - 104, canvas.width, 104);
    ctx.fillStyle = THEME_COLORS.mourningLine;
    ctx.font = '500 26px sans-serif';
    ctx.fillText(
      'Shia Updates — Please recite Namaz-e-Wehshat and Surah Fatiha',
      canvas.width / 2,
      canvas.height - 42,
      980
    );

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (!blob) {
      if (photoFile) {
        triggerBlobDownload(photoFile, photoFile.name);
        return 'downloaded';
      }
      return 'unavailable';
    }
    triggerBlobDownload(blob, `inteqal-${safeBase}.png`);
    return 'downloaded';
  } catch {
    if (photoFile) {
      triggerBlobDownload(photoFile, photoFile.name);
      return 'downloaded';
    }
    return 'unavailable';
  }
}

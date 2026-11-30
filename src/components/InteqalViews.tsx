import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Car,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  FileText,
  Loader2,
  MapPin,
  Navigation,
  Pencil,
  Phone,
  Share2,
  Trash2,
  User,
} from 'lucide-react';
import type { InteqalAnnouncement, LanguageCode } from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { formatReadableDate, formatTime12h } from '../utils/formatters';
import { buildAbsoluteDetailUrl } from '../utils/routing';
import {
  formatIstDateTimeLabel,
  getInteqalExpiryMs,
  isInteqalExpired,
} from '../utils/inteqalExpiry';
import { extractInteqalDeceasedInfo, getDeceasedGenderLabel } from '../utils/deceasedPerson';
import { CategoryIcon, LazyCarouselImage, ResilientImage } from './CategoryIcon';
import { EventDeleteSection } from './EventDeleteSection';

function cleanField(value?: string | null): string {
  if (!value) return '';
  const trimmed = String(value).trim();
  if (!trimmed) return '';
  const lower = trimmed.toLowerCase();
  if (lower === 'null' || lower === 'undefined' || lower === 'n/a') return '';
  return trimmed;
}

function formatAgeLabel(rawAge: string | undefined, lang: LanguageCode): string {
  const cleaned = cleanField(rawAge);
  if (!cleaned) return '';
  if (/^\d+$/.test(cleaned)) {
    if (lang === 'hi') return `${cleaned} वर्ष`;
    if (lang === 'ur') return `${cleaned} سال`;
    return `${cleaned} Years`;
  }
  return cleaned;
}

function buildGraveyardMapsUrl(item: InteqalAnnouncement): string {
  const parts = [item.graveyardName, item.graveyardLocation, item.city]
    .map((v) => cleanField(v))
    .filter(Boolean);
  const q = encodeURIComponent(parts.join(', '));
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}

export interface InteqalStatusBadge {
  label: string;
  tone: 'active' | 'upcoming' | 'expired' | 'archived';
}

/**
 * Standard Inteqal Card used in View All (Explore), Calendar, and My Published Events.
 */
export function InteqalCard({
  item,
  lang,
  onSelect,
  onEdit,
  onDelete,
  statusBadge,
  expiryLabel,
}: {
  item: InteqalAnnouncement;
  lang: LanguageCode;
  onSelect: (item: InteqalAnnouncement) => void;
  onEdit?: (item: InteqalAnnouncement) => void;
  onDelete?: (item: InteqalAnnouncement) => Promise<void> | void;
  statusBadge?: InteqalStatusBadge;
  expiryLabel?: string;
}) {
  const t = TRANSLATIONS[lang];
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const deceasedInfo = extractInteqalDeceasedInfo(item, lang);
  const deceasedSubline =
    deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel;
  const formattedTime = item.burialTime ? formatTime12h(item.burialTime) : '';

  const badgeToneClass =
    statusBadge?.tone === 'active'
      ? 'text-[#075B45]'
      : statusBadge?.tone === 'upcoming'
      ? 'text-[#755718]'
      : statusBadge?.tone === 'expired'
      ? 'text-red-700'
      : 'text-[#4E5B61]';

  return (
    <article
      onClick={() => onSelect(item)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(item);
        }
      }}
      className="group bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 overflow-hidden hover:border-[#075B45]/50 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45]"
    >
      <div>
        {/* Top 16:9 Image Container matching EventCard dimensions */}
        <div className="relative aspect-[16/9] bg-[#043D2E] overflow-hidden">
          {item.photoUrl ? (
            <ResilientImage
              src={item.photoUrl}
              alt={item.deceasedName}
              fallbackTitle={item.deceasedName}
              className="w-full h-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#075B45] via-[#054635] to-[#043D2E] islamic-lattice-bg flex flex-col items-center justify-center p-4 text-center">
              <CategoryIcon iconName="grave" className="w-8 h-8 text-[#BD984B] mb-1.5" />
              <span className="text-xs font-medium text-[#FAF7F0]">
                {t.inteqal.innaLillahi}
              </span>
            </div>
          )}
        </div>

        <div className="p-4 sm:p-5 space-y-3">
          {/* Quiet unboxed metadata line */}
          <div className="flex items-center justify-between gap-2 text-xs font-medium">
            <div className="flex items-center gap-1.5 text-[#075B45] min-w-0">
              <CategoryIcon iconName="grave" className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
              <span className="truncate">{t.inteqal.innaLillahi}</span>
            </div>
            {statusBadge && (
              <span className={`font-semibold shrink-0 whitespace-nowrap ${badgeToneClass}`}>
                {statusBadge.label}
              </span>
            )}
          </div>

          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-semibold text-[#263238] leading-snug line-clamp-2 group-hover:text-[#075B45] transition-colors">
              {deceasedInfo.name || item.deceasedName}
            </h3>
            {(deceasedSubline || cleanField(item.age) || deceasedInfo.gender) && (
              <div className="text-xs text-[#4E5B61]">
                {[
                  deceasedSubline,
                  cleanField(item.age),
                  deceasedInfo.gender ? getDeceasedGenderLabel(deceasedInfo.gender, lang) : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
            )}
          </div>

          {/* Burial & Graveyard Details */}
          <div className="space-y-1.5 text-xs sm:text-sm text-[#4E5B61]">
            <div className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
              <span className="tabular-nums truncate text-[#263238]">
                {formatReadableDate(item.burialDate, lang)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
              <span className="tabular-nums truncate">
                {t.inteqal.burialTime}: {formattedTime}
              </span>
            </div>
            <div className="flex items-start gap-2 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-[#BD984B] mt-0.5 shrink-0" />
              <span className="line-clamp-2 font-medium text-[#263238]">
                {cleanField(item.graveyardName) || cleanField(item.city)}
              </span>
            </div>
          </div>

          {expiryLabel && (
            <div className="text-[11px] text-[#4E5B61] border-t border-[#BD984B]/25 pt-2 tabular-nums">
              {expiryLabel}
            </div>
          )}
        </div>
      </div>

      {(onEdit || onDelete) && (
        <div
          className="px-4 sm:px-5 py-3 border-t border-[#BD984B]/25 bg-[#FAF7F0]/60 flex items-center justify-end gap-2"
          onClick={(e) => e.stopPropagation()}
        >
          {onEdit && !confirmingDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(item);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-xs font-semibold text-[#075B45] hover:bg-[#075B45] hover:text-[#FAF7F0] hover:border-[#075B45] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-3 h-3" />
              <span>{t.actions.edit}</span>
            </button>
          )}
          {onDelete && !confirmingDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setConfirmingDelete(true);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-700 hover:text-white hover:border-red-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3 h-3" />
              <span>{t.actions.delete}</span>
            </button>
          )}
          {onDelete && confirmingDelete && (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmingDelete(false)}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#BD984B]/45 bg-[#FFFDF8] text-xs font-medium text-[#263238] hover:bg-[#F2ECE0] cursor-pointer disabled:opacity-50"
              >
                {t.actions.cancel}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={async () => {
                  setDeleting(true);
                  try {
                    await onDelete(item);
                  } finally {
                    setDeleting(false);
                    setConfirmingDelete(false);
                  }
                }}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-red-700 text-white text-xs font-semibold hover:bg-red-800 inline-flex items-center gap-1 cursor-pointer disabled:opacity-60"
              >
                {deleting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                <span>Confirm</span>
              </button>
            </div>
          )}
        </div>
      )}
    </article>
  );
}

/**
 * Homepage-Exclusive Reference-Style Inteqal Card (Cream/Ivory + Dark Islamic Green + Gold).
 */
export function HomeInteqalCard({
  item,
  lang,
  onSelect,
  shouldSuppressClick,
  eagerImage = false,
  carouselTrackRef,
}: {
  item: InteqalAnnouncement;
  lang: LanguageCode;
  onSelect: (item: InteqalAnnouncement) => void;
  shouldSuppressClick?: () => boolean;
  eagerImage?: boolean;
  carouselTrackRef?: React.RefObject<HTMLDivElement | null>;
}) {
  const t = TRANSLATIONS[lang];
  const [photoFailed, setPhotoFailed] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    setPhotoFailed(false);
  }, [item.photoUrl]);

  useEffect(() => {
    if (!copiedShare) return;
    const timer = window.setTimeout(() => setCopiedShare(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedShare]);

  const deceasedInfo = extractInteqalDeceasedInfo(item, lang);
  const deceasedName = cleanField(deceasedInfo.name);
  const deceasedSubline =
    deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel;

  const burialDateClean = cleanField(item.burialDate);
  const formattedBurialDate = burialDateClean ? formatReadableDate(burialDateClean, lang) : '';

  const burialTimeClean = cleanField(item.burialTime);
  const formattedBurialTime = burialTimeClean ? formatTime12h(burialTimeClean) : '';

  const graveyardNameClean = cleanField(item.graveyardName);
  const cityClean = cleanField(item.city);
  const primaryLocation = graveyardNameClean || cityClean;

  const photoSrc = cleanField(item.photoUrl);
  const showPhoto = Boolean(photoSrc && !photoFailed);

  const handleActivate = () => {
    if (shouldSuppressClick?.()) return;
    onSelect(item);
  };

  const handleShare = async (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    const shareUrl = buildAbsoluteDetailUrl('inteqal', item.id);
    const title = deceasedName
      ? `${t.inteqal.sectionTitle}: ${deceasedName}`
      : t.inteqal.sectionTitle;
    const summaryParts = [
      deceasedName,
      deceasedSubline,
      formattedBurialDate && formattedBurialTime
        ? `${formattedBurialDate} · ${formattedBurialTime}`
        : formattedBurialDate || formattedBurialTime,
      graveyardNameClean && cityClean
        ? `${graveyardNameClean}, ${cityClean}`
        : primaryLocation,
    ].filter(Boolean);
    const shareText = `${summaryParts.join(' · ')}\n${shareUrl}`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title,
          text: summaryParts.join(' · '),
          url: shareUrl,
        });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === 'AbortError') return;
      }
    }

    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(shareText);
        setCopiedShare(true);
        return;
      } catch {
        // Fallback below
      }
    }

    try {
      const textarea = document.createElement('textarea');
      textarea.value = shareText;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopiedShare(true);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <article
      onClick={handleActivate}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(item);
        }
      }}
      className="group relative h-full rounded-2xl border border-[#BD984B]/65 hover:border-[#BD984B] bg-gradient-to-br from-[#FCF9F1] via-[#FAF7F0] to-[#F3E9D0] shadow-sm hover:shadow-md transition-all cursor-pointer overflow-hidden flex flex-col justify-between select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45]"
    >
      {/* Subtle Islamic Architectural / Mosque Silhouette in Bottom-Right Background */}
      <svg
        viewBox="0 0 220 140"
        aria-hidden="true"
        className="pointer-events-none select-none absolute bottom-0 right-2 w-32 h-20 sm:w-36 sm:h-24 text-[#075B45]/[0.075]"
        fill="currentColor"
      >
        <path d="M26 140V68h10v72H26zm2-76l3-10 3 10h-6z" />
        <path d="M184 140V60h11v80h-11zm2.5-84l3-11 3 11h-6z" />
        <path d="M52 140V92c0-11 9-20 20-20s20 9 20 20v48H52z" />
        <path d="M142 140V94c0-10 8-18 18-18s18 8 18 18v46h-36z" />
        <path d="M110 18l2.2 8h-4.4L110 18z" />
        <circle cx="110" cy="29" r="2.2" />
        <path d="M76 140V84c0-20 15-42 34-52 19 10 34 32 34 52v56H76z" />
        <path
          d="M99 140v-26c0-8 5-15 11-19 6 4 11 11 11 19v26H99z"
          fill="#FAF7F0"
          fillOpacity="0.45"
        />
      </svg>

      {/* Horizontal Card Body */}
      <div className="relative z-10 p-3.5 sm:p-4 flex flex-row items-start gap-3 sm:gap-3.5 h-full">
        {/* Left Section: Deceased Photograph (3:4 Gold-Bordered Portrait Frame) */}
        <div className="w-[92px] sm:w-[104px] lg:w-[96px] xl:w-[108px] shrink-0">
          <div className="w-full aspect-[3/4] rounded-xl border-[1.5px] border-[#BD984B] bg-[#F4ECD7] overflow-hidden shadow-xs">
            {showPhoto ? (
              <LazyCarouselImage
                src={photoSrc}
                alt={deceasedName || t.inteqal.menuTitle}
                eager={eagerImage}
                scrollRootRef={carouselTrackRef}
                placeholderClassName="bg-[#F4ECD7]"
                onError={() => setPhotoFailed(true)}
                className="w-full h-full object-cover object-top block transition-transform duration-300 group-hover:scale-[1.02]"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#075B45] via-[#054635] to-[#043D2E] islamic-lattice-bg flex flex-col items-center justify-center p-2 text-center">
                <CategoryIcon iconName="grave" className="w-5 h-5 sm:w-6 sm:h-6 text-[#BD984B] mb-1" />
                <span className="text-[9px] sm:text-[10px] font-medium text-[#FAF7F0] leading-snug line-clamp-2">
                  {t.inteqal.innaLillahi}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Right Section: Structured Announcement Details */}
        <div className="flex-1 min-w-0 space-y-1.5 pb-6">
          {/* 1. Deceased Person's Full Name & Dynamic Relationship */}
          <div className="space-y-0.5">
            <h3 className="text-sm sm:text-[15px] font-bold text-[#075B45] leading-snug break-words group-hover:text-[#054635] transition-colors">
              {deceasedName}
            </h3>

            {/* 2. Son of / Daughter of [Father's Name] */}
            {deceasedSubline && (
              <div className="text-xs font-medium text-[#263238] break-words leading-snug">
                {deceasedSubline}
              </div>
            )}
          </div>

          {/* 4. Thin Gold Horizontal Separator */}
          <div
            aria-hidden="true"
            className="h-[1px] w-full bg-gradient-to-r from-[#BD984B]/85 via-[#BD984B]/45 to-transparent"
          />

          {/* 5-8. Namaz-e-Janaza Date, Time, Funeral Location */}
          <div className="space-y-1 text-xs text-[#263238]">
            {formattedBurialDate && (
              <div className="flex items-start gap-1.5 min-w-0">
                <Calendar className="w-3.5 h-3.5 text-[#BD984B] mt-0.5 shrink-0" />
                <span className="font-medium tabular-nums break-words leading-snug">
                  {formattedBurialDate}
                </span>
              </div>
            )}

            {formattedBurialTime && (
              <div className="flex items-start gap-1.5 min-w-0">
                <Clock className="w-3.5 h-3.5 text-[#BD984B] mt-0.5 shrink-0" />
                <span className="font-medium tabular-nums break-words leading-snug">
                  {formattedBurialTime}
                </span>
              </div>
            )}

            {primaryLocation && (
              <div className="flex items-start gap-1.5 min-w-0 pr-7">
                <MapPin className="w-3.5 h-3.5 text-[#BD984B] mt-0.5 shrink-0" />
                <div className="min-w-0 font-semibold text-[#263238] leading-snug break-words">
                  {primaryLocation}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom-Right Minimal Emerald Share Icon Button */}
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            void handleShare(e);
          }
        }}
        onClick={(e) => void handleShare(e)}
        aria-label={copiedShare ? t.actions.linkCopied : t.actions.share}
        title={copiedShare ? t.actions.linkCopied : t.actions.share}
        className="absolute bottom-2.5 right-2.5 z-20 w-8 h-8 rounded-full flex items-center justify-center text-[#075B45] hover:bg-[#075B45]/10 active:bg-[#075B45]/15 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45]"
      >
        {copiedShare ? (
          <Check className="w-4 h-4 text-[#075B45]" />
        ) : (
          <Share2 className="w-4 h-4 text-[#075B45]" />
        )}
      </button>
    </article>
  );
}

/**
 * Homepage-Exclusive Horizontal Swipeable Inteqal Carousel.
 * Supports native Android/iOS touch swipe without blocking vertical page scrolling,
 * desktop mouse drag-to-scroll (with click suppression), and subtle prev/next arrows.
 */
export function HomeInteqalCarousel({
  items,
  lang,
  onSelect,
}: {
  items: InteqalAnnouncement[];
  lang: LanguageCode;
  onSelect: (item: InteqalAnnouncement) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const suppressClickUntilRef = useRef<number>(0);
  const [isDragging, setIsDragging] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(items.length > 1);

  const updateScrollArrows = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const isRtl =
      typeof window !== 'undefined' && window.getComputedStyle(el).direction === 'rtl';
    if (isRtl) {
      const absLeft = Math.abs(el.scrollLeft);
      setCanScrollRight(absLeft > 8);
      setCanScrollLeft(maxScroll - absLeft > 8);
    } else {
      setCanScrollLeft(el.scrollLeft > 8);
      setCanScrollRight(maxScroll - el.scrollLeft > 8);
    }
  }, []);

  useEffect(() => {
    updateScrollArrows();
    window.addEventListener('resize', updateScrollArrows);
    return () => window.removeEventListener('resize', updateScrollArrows);
  }, [items.length, updateScrollArrows]);

  const scrollByCard = (direction: -1 | 1) => {
    const el = trackRef.current;
    if (!el) return;
    const firstSlide = el.firstElementChild as HTMLElement | null;
    const step = firstSlide
      ? firstSlide.getBoundingClientRect().width + 16
      : Math.max(280, Math.round(el.clientWidth * 0.8));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const handleMousePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || items.length <= 1) return;
    const el = trackRef.current;
    if (!el) return;

    const startX = e.clientX;
    const startScrollLeft = el.scrollLeft;
    let moved = false;

    const prevSnap = el.style.scrollSnapType;
    const prevBehavior = el.style.scrollBehavior;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const dx = moveEvent.clientX - startX;
      if (!moved && Math.abs(dx) > 6) {
        moved = true;
        setIsDragging(true);
        el.style.scrollSnapType = 'none';
        el.style.scrollBehavior = 'auto';
      }
      if (moved) {
        el.scrollLeft = startScrollLeft - dx;
      }
    };

    const cleanup = () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', cleanup);
      window.removeEventListener('pointercancel', cleanup);
      if (moved) {
        suppressClickUntilRef.current = Date.now() + 260;
        el.style.scrollSnapType = prevSnap;
        el.style.scrollBehavior = prevBehavior;
        setIsDragging(false);
        updateScrollArrows();
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
  };

  const isSingle = items.length === 1;

  return (
    <div className="relative group/carousel">
      {!isSingle && canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByCard(-1)}
          aria-label="Previous Inteqal card"
          className="hidden sm:flex items-center justify-center w-10 h-10 rounded-full bg-[#FFFDF8]/95 border border-[#BD984B]/60 text-[#075B45] shadow-md hover:bg-[#075B45] hover:text-[#FAF7F0] transition-colors absolute left-2 top-1/2 -translate-y-1/2 z-20 cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      )}

      {!isSingle && canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByCard(1)}
          aria-label="Next Inteqal card"
          className="hidden sm:flex items-center justify-center w-10 h-10 rounded-full bg-[#FFFDF8]/95 border border-[#BD984B]/60 text-[#075B45] shadow-md hover:bg-[#075B45] hover:text-[#FAF7F0] transition-colors absolute right-2 top-1/2 -translate-y-1/2 z-20 cursor-pointer"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      )}

      <div
        ref={trackRef}
        onScroll={updateScrollArrows}
        onPointerDown={handleMousePointerDown}
        role="region"
        aria-label="Inteqal horizontal carousel"
        className={`flex items-stretch gap-4 overflow-x-auto overscroll-x-contain snap-x snap-mandatory scroll-smooth no-scrollbar pb-1 ${
          isDragging ? 'cursor-grabbing' : items.length > 1 ? 'sm:cursor-grab' : ''
        }`}
      >
        {items.map((item, idx) => (
          <div
            key={item.id}
            className="w-full md:w-[calc((100%-1rem)/2)] lg:w-[calc((100%-2rem)/3)] shrink-0 snap-start"
          >
            <HomeInteqalCard
              item={item}
              lang={lang}
              onSelect={onSelect}
              eagerImage={idx < 3}
              carouselTrackRef={trackRef}
              shouldSuppressClick={() => Date.now() < suppressClickUntilRef.current}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

export function InteqalDetailView({
  item,
  lang,
  isPublisher = false,
  isAdmin = false,
  onEdit,
  onDelete,
}: {
  item: InteqalAnnouncement;
  lang: LanguageCode;
  isPublisher?: boolean;
  isAdmin?: boolean;
  onEdit?: (item: InteqalAnnouncement) => void;
  onDelete?: (item: InteqalAnnouncement) => Promise<void>;
}) {
  const t = TRANSLATIONS[lang];
  const [prayerGuideOpen, setPrayerGuideOpen] = useState(false);
  const [profilePhotoFailed, setProfilePhotoFailed] = useState(false);
  const guidePanelId = useId();

  useEffect(() => {
    setPrayerGuideOpen(false);
    setProfilePhotoFailed(false);
  }, [item.id, item.photoUrl]);

  const deceasedInfo = extractInteqalDeceasedInfo(item, lang);
  const deceasedName = cleanField(deceasedInfo.name);
  const fatherName = cleanField(deceasedInfo.fatherName);
  const deceasedSubline =
    deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel;
  const ageLabel = formatAgeLabel(item.age, lang);
  const birthDateClean = cleanField(item.birthDate);
  const optionalDemise = item as InteqalAnnouncement & {
    demiseDate?: string;
    dateOfDemise?: string;
  };
  const demiseDateClean = cleanField(optionalDemise.demiseDate || optionalDemise.dateOfDemise);
  const cityClean = cleanField(item.city);
  const burialDateClean = cleanField(item.burialDate);
  const burialTimeClean = cleanField(item.burialTime);
  const applicantName = cleanField(item.applicantName);
  const applicantRelation = cleanField(item.applicantRelation);
  const applicantContact = cleanField(item.applicantContact);
  const graveyardName = cleanField(item.graveyardName);
  const graveyardLocation = cleanField(item.graveyardLocation);
  const condolenceNotice = cleanField(item.condolenceNotice);
  const photoSrc = cleanField(item.photoUrl);
  const parkingLabel =
    item.parkingAvailability === 'two_wheeler'
      ? t.details.parkingTwoWheeler
      : item.parkingAvailability === 'two_and_four_wheeler'
      ? t.details.parkingBoth
      : item.parkingAvailability === 'not_available'
      ? t.details.parkingNotAvailable
      : null;

  const formattedTime = burialTimeClean ? formatTime12h(burialTimeClean) : '';
  const formattedBurialDate = burialDateClean ? formatReadableDate(burialDateClean, lang) : '';
  const formattedDemiseDate = demiseDateClean ? formatReadableDate(demiseDateClean, lang) : '';
  const formattedBirthDate = birthDateClean ? formatReadableDate(birthDateClean, lang) : '';
  const expiryMs = getInteqalExpiryMs(item);
  const expired = isInteqalExpired(item);
  const canEdit = isPublisher && (item.status !== 'archived' || isAdmin) && Boolean(onEdit);
  const showProfilePhoto = Boolean(photoSrc && !profilePhotoFailed);

  const hasEventInfoRows = Boolean(
    formattedDemiseDate ||
      formattedBirthDate ||
      formattedBurialDate ||
      formattedTime ||
      applicantName ||
      applicantContact ||
      parkingLabel
  );

  const hasLocationSection = Boolean(graveyardName || graveyardLocation || cityClean);

  return (
    <div className="max-w-3xl mx-auto space-y-4 sm:space-y-5">
      {/* Publisher Expired Notice Banner */}
      {expired && (
        <div className="p-4 sm:p-5 rounded-[20px] bg-[#FCF6E8] border border-[#BD984B]/60 flex items-start gap-3 text-xs sm:text-sm text-[#263238] shadow-xs">
          <AlertCircle className="w-5 h-5 text-[#BD984B] shrink-0 mt-0.5" />
          <div className="space-y-1 min-w-0">
            <div className="font-semibold text-[#263238]">
              This Inteqal listing has expired and is hidden from public listings and search.
            </div>
            <p className="text-xs text-[#4E5B61] leading-relaxed">
              {expiryMs !== null
                ? `Public visibility ended at ${formatIstDateTimeLabel(expiryMs)} (24 hours after the scheduled Namaz-e-Janaza). `
                : ''}
              {canEdit
                ? 'You can edit the burial date/time or details below to update or restore visibility.'
                : ''}
            </p>
          </div>
        </div>
      )}

      {/* 1. Compact Horizontal Deceased Profile Card */}
      <section className="rounded-[20px] border border-[#BD984B]/55 bg-gradient-to-br from-[#FCF9F1] via-[#FAF7F0] to-[#F5ECD4] shadow-xs p-4 sm:p-6">
        <div className="flex flex-col min-[340px]:flex-row items-start gap-4 sm:gap-5">
          {/* Left: Rounded 3:4 Portrait Photograph with Champagne-Gold Border */}
          <div className="w-[132px] mx-auto min-[340px]:mx-0 min-[340px]:w-[99px] sm:w-[126px] shrink-0">
            <div className="w-full aspect-[3/4] rounded-2xl border-[1.5px] border-[#BD984B] bg-[#F4ECD7] overflow-hidden shadow-xs">
              {showProfilePhoto ? (
                <img
                  src={photoSrc}
                  alt={deceasedName || t.inteqal.menuTitle}
                  referrerPolicy="no-referrer"
                  onError={() => setProfilePhotoFailed(true)}
                  className="w-full h-full object-cover object-top block"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#075B45] via-[#054635] to-[#043D2E] islamic-lattice-bg flex items-center justify-center p-2.5 text-center">
                  <CategoryIcon iconName="grave" className="w-7 h-7 sm:w-8 sm:h-8 text-[#BD984B]" />
                </div>
              )}
            </div>
          </div>

          {/* Right: Name, Father's Name, Age, Inna Lillahi, and Edit Action */}
          <div className="flex-1 min-w-0 w-full space-y-2.5">
            <div className="flex flex-wrap items-start justify-between gap-2.5">
              <div className="min-w-0 flex-1 space-y-1">
                <h1 className="text-lg sm:text-2xl font-bold text-[#075B45] leading-snug break-words text-balance">
                  {deceasedName}
                </h1>

                {(deceasedSubline || ageLabel || deceasedInfo.gender) && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm font-medium text-[#263238]">
                    {deceasedSubline && (
                      <span className="font-semibold break-words">
                        {deceasedSubline}
                      </span>
                    )}
                    {deceasedSubline && ageLabel && (
                      <span aria-hidden="true" className="text-[#BD984B]">
                        ·
                      </span>
                    )}
                    {ageLabel && <span className="tabular-nums text-[#4E5B61]">{ageLabel}</span>}
                    {(deceasedSubline || ageLabel) && deceasedInfo.gender && (
                      <span aria-hidden="true" className="text-[#BD984B]">
                        ·
                      </span>
                    )}
                    {deceasedInfo.gender && (
                      <span className="text-[#4E5B61]">
                        {getDeceasedGenderLabel(deceasedInfo.gender, lang)}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>

            {cityClean && (
              <>
                <div
                  aria-hidden="true"
                  className="h-[1px] w-full bg-gradient-to-r from-[#BD984B]/75 via-[#BD984B]/35 to-transparent"
                />

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm">
                  <span className="inline-flex items-center gap-1.5 text-[#263238] font-medium">
                    <MapPin className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                    <span>{cityClean}</span>
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      </section>

      {/* 2. Event Information Card */}
      {hasEventInfoRows && (
        <section className="rounded-[20px] border border-[#BD984B]/40 bg-[#FFFDF8] shadow-xs p-4 sm:p-6 space-y-3.5 text-sm">
          {(formattedDemiseDate || formattedBirthDate) && (
            <div
              className={`grid gap-3 sm:gap-4 ${
                formattedDemiseDate && formattedBirthDate ? 'grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {formattedDemiseDate && (
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                    <Calendar className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                    <span className="truncate">Date of Demise</span>
                  </div>
                  <div className="font-semibold text-[#263238] tabular-nums break-words">
                    {formattedDemiseDate}
                  </div>
                </div>
              )}

              {formattedBirthDate && (
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                    <Calendar className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                    <span className="truncate">Date of Birth (DOB)</span>
                  </div>
                  <div className="font-semibold text-[#263238] tabular-nums break-words">
                    {formattedBirthDate}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Namaz-e-Janaza Burial Date & Time Side-by-Side */}
          {(formattedBurialDate || formattedTime) && (
            <div
              className={`grid gap-3 sm:gap-4 ${
                formattedBurialDate && formattedTime ? 'grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {formattedBurialDate && (
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                    <Calendar className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                    <span className="break-words">Namaz-e-Janaza Date</span>
                  </div>
                  <div className="font-semibold text-[#263238] tabular-nums break-words">
                    {formattedBurialDate}
                  </div>
                </div>
              )}

              {formattedTime && (
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                    <Clock className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                    <span className="break-words">{t.inteqal.burialTime}</span>
                  </div>
                  <div className="font-semibold text-[#263238] tabular-nums break-words">
                    {formattedTime}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Applicant Name & Contact Side-by-Side */}
          {(applicantName || applicantContact) && (
            <div
              className={`grid gap-3 sm:gap-4 ${
                applicantName && applicantContact ? 'grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {applicantName && (
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                    <User className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                    <span className="break-words">{t.inteqal.applicantName}</span>
                  </div>
                  <div className="font-semibold text-[#263238] break-words">{applicantName}</div>
                  {applicantRelation && (
                    <div className="text-xs text-[#4E5B61] break-words">{applicantRelation}</div>
                  )}
                </div>
              )}

              {applicantContact && (
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                    <Phone className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                    <span className="break-words">{t.inteqal.applicantContact}</span>
                  </div>
                  <a
                    href={`tel:${applicantContact}`}
                    className="inline-flex items-center min-h-[32px] font-semibold text-[#075B45] hover:underline tabular-nums break-all"
                  >
                    {applicantContact}
                  </a>
                </div>
              )}
            </div>
          )}

          {parkingLabel && (
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs text-[#4E5B61]">
                <Car className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                <span>{t.details.parkingLabel}</span>
              </div>
              <div className="font-semibold text-[#263238] break-words">{parkingLabel}</div>
            </div>
          )}
        </section>
      )}

      {/* 3. Funeral & Burial Location Card with Live Google Maps */}
      {hasLocationSection && (
        <section className="rounded-[20px] border border-[#BD984B]/40 bg-[#FFFDF8] shadow-xs p-4 sm:p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#BD984B]/25 pb-3">
            <MapPin className="w-4 h-4 text-[#BD984B] shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-[#075B45]">
              {t.inteqal.graveyardName}
            </h2>
          </div>

          <div className="flex flex-col min-[340px]:flex-row items-stretch gap-3.5 sm:gap-5">
            {/* Left Side: Square Map Preview */}
            <div className="w-full min-[340px]:w-[128px] min-[400px]:w-[148px] sm:w-[196px] md:w-[212px] aspect-square shrink-0 rounded-2xl overflow-hidden border border-[#BD984B]/45 bg-[#FAF7F0]">
              <iframe
                title={`Map for ${graveyardName || cityClean}`}
                loading="lazy"
                className="w-full h-full border-0 block"
                src={`https://maps.google.com/maps?q=${encodeURIComponent(
                  [graveyardName, graveyardLocation, cityClean].filter(Boolean).join(', ')
                )}&t=&z=14&ie=UTF8&iwloc=&output=embed`}
              />
            </div>

            {/* Right Side: Kabrastan Name, Location Text, and Get Directions Button Below */}
            <div className="flex-1 min-w-0 flex flex-col justify-between gap-3.5">
              <div className="space-y-1.5 min-w-0">
                {graveyardName && (
                  <div className="text-sm sm:text-base font-semibold text-[#263238] leading-snug break-words">
                    {graveyardName}
                  </div>
                )}
                {(graveyardLocation || cityClean) && (
                  <div className="text-xs sm:text-sm text-[#4E5B61] leading-relaxed break-words">
                    {[graveyardLocation, cityClean].filter(Boolean).join(', ')}
                  </div>
                )}
              </div>

              <a
                href={buildGraveyardMapsUrl(item)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[44px] sm:min-h-[48px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-xs sm:text-sm font-semibold hover:bg-[#054635] transition-colors cursor-pointer"
              >
                <Navigation className="w-4 h-4 shrink-0" />
                <span>{t.actions.getDirections}</span>
              </a>
            </div>
          </div>
        </section>
      )}

      {/* 4. Announcement & Condolence Notice Card */}
      {condolenceNotice && (
        <section className="rounded-[20px] border border-[#BD984B]/45 bg-[#FCF9F1] shadow-xs p-4 sm:p-6 space-y-2.5">
          <div className="flex items-center gap-2 border-b border-[#BD984B]/25 pb-2.5">
            <FileText className="w-4 h-4 text-[#BD984B] shrink-0" />
            <h2 className="text-sm sm:text-base font-bold text-[#075B45]">
              {t.inteqal.condolenceNotice}
            </h2>
          </div>
          <p className="text-sm sm:text-[15px] text-[#263238] leading-relaxed whitespace-pre-line break-words">
            {condolenceNotice}
          </p>
        </section>
      )}

      {/* 5. Namaz-e-Wehshat Request (Subtle Green-Tinted Section) */}
      {item.requestNamazEWehshat && (
        <section className="rounded-[20px] border border-[#075B45]/25 bg-[#075B45]/[0.06] p-4 sm:p-5 space-y-1.5 shadow-xs">
          <h2 className="text-sm sm:text-base font-bold text-[#075B45]">
            {t.inteqal.namazEWehshatHeading}
          </h2>
          <p className="text-xs sm:text-sm font-medium text-[#263238] leading-relaxed break-words">
            {t.inteqal.namazEWehshatBody}
          </p>
        </section>
      )}

      {/* 6. Collapsible Namaz-e-Wehshat Prayer Guide Accordion (Default: Collapsed) */}
      <section className="rounded-[20px] border border-[#BD984B]/45 bg-[#FCF9F1] shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={() => setPrayerGuideOpen((prev) => !prev)}
          aria-expanded={prayerGuideOpen}
          aria-controls={guidePanelId}
          className="w-full p-4 sm:p-5 text-left flex items-start sm:items-center justify-between gap-3 hover:bg-[#FAF4E4]/75 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#075B45] min-h-[68px]"
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-xl bg-[#075B45]/10 border border-[#BD984B]/40 text-[#075B45] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <h2 className="text-sm sm:text-base font-bold text-[#075B45] leading-snug break-words">
                How to Recite Namaz-e-Wehshat
              </h2>
              <p className="text-xs sm:text-sm text-[#4E5B61]">
                Prayer guide · Step-by-step instructions
              </p>
              <div className="pt-1 sm:hidden">
                <span className="text-xs font-semibold text-[#755718]">
                  {prayerGuideOpen ? 'Hide Prayer Instructions' : 'View Prayer Instructions'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 pt-0.5 sm:pt-0">
            <span className="hidden sm:inline text-xs font-semibold text-[#755718] whitespace-nowrap">
              {prayerGuideOpen ? 'Hide Prayer Instructions' : 'View Prayer Instructions'}
            </span>
            <span className="w-9 h-9 rounded-xl bg-[#FFFDF8] border border-[#BD984B]/45 text-[#075B45] flex items-center justify-center shrink-0">
              {prayerGuideOpen ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </div>
        </button>

        <div
          id={guidePanelId}
          aria-hidden={!prayerGuideOpen}
          className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${
            prayerGuideOpen
              ? 'grid-rows-[1fr] opacity-100'
              : 'grid-rows-[0fr] opacity-0 invisible'
          }`}
        >
          <div className="overflow-hidden">
            <div className="px-4 pb-5 pt-2 sm:px-6 sm:pb-6 border-t border-[#BD984B]/25 space-y-5">
              {/* When to Pray */}
              <div className="space-y-2 text-sm text-[#263238] leading-relaxed pt-2">
                <h3 className="text-sm sm:text-base font-semibold text-[#075B45]">
                  When to Pray
                </h3>
                <ul className="space-y-2 pl-1">
                  <li>
                    <span className="font-semibold text-[#263238]">• Timing:</span> The first
                    night after burial, best performed after &apos;Isha prayer.
                  </li>
                  <li>
                    <span className="font-semibold text-[#263238]">• Delayed burial:</span> If
                    burial is delayed or the body is moved elsewhere, defer the prayer until the
                    first night after burial takes place.
                  </li>
                </ul>
              </div>

              <div aria-hidden="true" className="h-[1px] w-full bg-[#BD984B]/25" />

              {/* Step-by-Step Method */}
              <div className="space-y-3 text-sm text-[#263238] leading-relaxed">
                <h3 className="text-sm sm:text-base font-semibold text-[#075B45]">
                  Step-by-Step Method
                </h3>
                <ol className="space-y-3.5 pl-1">
                  <li>
                    <span className="font-semibold text-[#263238]">1. Niyyah (Intention):</span>{' '}
                    Form the intention to pray two rak&apos;ahs of Namaz-e-Wahshat seeking nearness
                    to Allah and gifting the reward to the deceased.
                  </li>
                  <li className="space-y-1.5">
                    <div className="font-semibold text-[#263238]">2. First Rak&apos;ah:</div>
                    <ul className="space-y-1.5 pl-4 text-[#4E5B61]">
                      <li>• Recite Surah Al-Fatihah (Al-Hamd).</li>
                      <li>
                        • Recite Ayat al-Kursi once (an alternative method uses Surah Al-Ikhlas /
                        Tawhid twice).
                      </li>
                      <li>• Perform Ruku and Sujud as normal.</li>
                    </ul>
                  </li>
                  <li className="space-y-1.5">
                    <div className="font-semibold text-[#263238]">3. Second Rak&apos;ah:</div>
                    <ul className="space-y-1.5 pl-4 text-[#4E5B61]">
                      <li>• Stand up and recite Surah Al-Fatihah (Al-Hamd).</li>
                      <li>
                        • Recite Surah Al-Qadr 10 times (an alternative method uses Surah
                        Al-Takathur 10 times).
                      </li>
                      <li>
                        • Perform Ruku, Sujud, Tashahhud, and Salaam (Qunoot may also be performed
                        before Ruku).
                      </li>
                    </ul>
                  </li>
                </ol>
              </div>

              <div aria-hidden="true" className="h-[1px] w-full bg-[#BD984B]/25" />

              {/* Post-Prayer Supplication & Complete Dua */}
              <div className="space-y-2.5 text-sm text-[#263238] leading-relaxed">
                <h3 className="text-sm sm:text-base font-semibold text-[#075B45]">
                  Post-Prayer Supplication
                </h3>
                <p>
                  After Salaam, recite the salawat to gift the reward of the prayer, inserting the
                  deceased person&apos;s name (and their father&apos;s name) where indicated:
                </p>
                <div className="rounded-2xl bg-[#FFFDF8] border border-[#BD984B]/40 p-4 text-xs sm:text-sm font-medium text-[#263238] space-y-2.5">
                  <p className="italic leading-relaxed break-words">
                    Allahumma salli &apos;ala Muhammadin wa ali Muhammad, wab&apos;ath thawabaha
                    ila qabri dhalikal mayyit [Name of deceased bin Father&apos;s name].
                  </p>
                  {deceasedName && (
                    <p className="text-xs sm:text-sm text-[#075B45] border-t border-[#BD984B]/20 pt-2.5 leading-relaxed break-words">
                      For {deceasedName}: Allahumma salli &apos;ala Muhammadin wa ali Muhammad,
                      wab&apos;ath thawabaha ila qabri dhalikal mayyit{' '}
                      <span className="font-semibold">
                        {deceasedName}
                        {fatherName && deceasedInfo.gender
                          ? ` ${deceasedInfo.gender === 'female' ? 'bint' : 'bin'} ${fatherName}`
                          : ''}
                      </span>
                      .
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {isPublisher && (canEdit || onDelete) && (
        <EventDeleteSection
          itemTitle={deceasedName || t.inteqal.menuTitle}
          heading="Manage Inteqal Listing"
          description="As the publisher, you can edit or permanently delete this Inteqal announcement from Shia Updates."
          editLabel={t.actions.edit}
          buttonLabel={t.actions.delete}
          onEdit={canEdit && onEdit ? () => onEdit(item) : undefined}
          onConfirmDelete={onDelete ? () => onDelete(item) : undefined}
        />
      )}
    </div>
  );
}

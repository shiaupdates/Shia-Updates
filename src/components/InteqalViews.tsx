import { useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  Car,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  FileText,
  Flag,
  MapPin,
  MessageSquare,
  MoreVertical,
  Navigation,
  Pencil,
  Phone,
  Trash2,
  User,
} from 'lucide-react';
import type {
  ContactRequestRecord,
  HijriMonthStartRecord,
  InteqalAnnouncement,
  LanguageCode,
  ReportReason,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { downloadInteqalIcs, formatReadableDate, formatTime12h } from '../utils/formatters';
import {
  formatIstDateTimeLabel,
  getInteqalExpiryMs,
  isInteqalExpired,
} from '../utils/inteqalExpiry';
import {
  extractInteqalDeceasedInfo,
  resolveInteqalCardImage,
} from '../utils/deceasedPerson';
import { formatIndianHijriDateLabel } from '../utils/indianShiaHijri';
import {
  buildInteqalSharePayload,
  saveInteqalImage,
} from '../utils/shareListing';
import {
  canViewerAccessPrivateContact,
  getContactVisibilityLabel,
  normalizeContactVisibility,
} from '../utils/contactPrivacy';
import {
  fetchListingPrivateContact,
  getCachedListingPrivateContact,
} from '../services/firestoreService';
import type { ContactRequestTarget } from './ContactRequestModal';
import { LazyCarouselImage, ResilientImage } from './CategoryIcon';
import { DeleteConfirmationDialog } from './DeleteConfirmationDialog';
import { InteqalStrip } from './InteqalStrip';
import { PeekCarousel } from './PeekCarousel';
import { ReportListingModal } from './ReportListingModal';
import { VerifiedOrganizerBadge } from './VerifiedOrganizerBadge';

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
    if (lang === 'hinglish') return `${cleaned} Saal`;
    return `${cleaned} Years`;
  }
  return cleaned;
}

function buildGraveyardMapsUrl(item: InteqalAnnouncement): string {
  const parts = [
    item.graveyardName,
    item.graveyardLocation,
    item.janazaPlace,
    item.city,
  ]
    .map((v) => cleanField(v))
    .filter(Boolean);
  const q = encodeURIComponent(parts.join(', '));
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}

function SoberPortraitFallback() {
  return (
    <div className="w-full h-full bg-slate-100 flex flex-col items-center justify-center p-2 text-center">
      <User className="w-7 h-7 text-slate-400" />
    </div>
  );
}

export interface InteqalStatusBadge {
  label: string;
  tone: 'active' | 'upcoming' | 'expired' | 'archived';
}

/**
 * Standard Sober Inteqal Card used in View All (Explore), Calendar, and My Listings.
 */
export function InteqalCard({
  item,
  lang,
  hijriMonthStarts = [],
  onSelect,
  statusBadge,
  expiryLabel,
  currentUid,
  onOpenContactRequest,
}: {
  item: InteqalAnnouncement;
  lang: LanguageCode;
  hijriMonthStarts?: HijriMonthStartRecord[];
  onSelect: (item: InteqalAnnouncement) => void;
  statusBadge?: InteqalStatusBadge;
  expiryLabel?: string;
  currentUid?: string | null;
  onOpenContactRequest?: (target: ContactRequestTarget) => void;
}) {
  const cardImg = resolveInteqalCardImage(item);
  const cardPhotoSrc = cleanField(cardImg.cardSrc);
  const deceasedInfo = extractInteqalDeceasedInfo(item, lang);
  const deceasedName = cleanField(deceasedInfo.name) || item.deceasedName;
  const deceasedSubline =
    deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel;
  const ageLabel = formatAgeLabel(item.age, lang);

  const inteqalDateClean = cleanField(item.inteqalDate);
  const formattedInteqalDate = inteqalDateClean
    ? formatReadableDate(inteqalDateClean, lang)
    : '';

  const burialDateClean = cleanField(item.burialDate);
  const formattedBurialDate = burialDateClean
    ? formatReadableDate(burialDateClean, lang)
    : '';

  const formattedTime = item.burialTime ? formatTime12h(item.burialTime) : '';
  const janazaPlaceClean = cleanField(item.janazaPlace);
  const qabristanLabel = [cleanField(item.graveyardName), cleanField(item.city)]
    .filter(Boolean)
    .join(', ');
  const sharePayload = buildInteqalSharePayload(item, lang, hijriMonthStarts);
  const organizerUid = item.submittedByUid || '';
  const isOwner = Boolean(currentUid && organizerUid && currentUid === organizerUid);
  const contactVisibility = normalizeContactVisibility(item);
  const showSamparkBtn = Boolean(
    onOpenContactRequest && organizerUid && !isOwner && contactVisibility !== 'public'
  );

  const badgeToneClass =
    statusBadge?.tone === 'active'
      ? 'bg-white/15 text-white border border-white/20'
      : statusBadge?.tone === 'upcoming'
      ? 'bg-slate-700/80 text-slate-100 border border-slate-600'
      : statusBadge?.tone === 'expired'
      ? 'bg-red-900/60 text-red-100 border border-red-400/40'
      : 'bg-slate-700/60 text-slate-200 border border-slate-600';

  const displayInteqalDate = formattedInteqalDate || formattedBurialDate;
  const displayLocation = qabristanLabel || janazaPlaceClean;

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
      className="group w-full h-full bg-white rounded-2xl border border-slate-300 shadow-xs overflow-hidden hover:border-slate-500 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2937]"
    >
      <div className="p-4 flex-1 flex flex-col justify-center space-y-3">
        {/* Left 3:4 Portrait + Right Identity & 3 Compact Info Lines */}
        <div className="flex flex-row items-start gap-3">
          <div className="w-[104px] sm:w-[116px] shrink-0 self-start">
            <div className="w-full aspect-[3/4] rounded-xl border border-slate-200 bg-slate-100 overflow-hidden">
              {cardPhotoSrc ? (
                <ResilientImage
                  src={cardPhotoSrc}
                  alt={deceasedName}
                  fallbackTitle={deceasedName}
                  soberFallback
                  loading="lazy"
                  className="w-full h-full object-cover object-top"
                />
              ) : (
                <SoberPortraitFallback />
              )}
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-1">
            {statusBadge && (
              <div className="flex items-center gap-1.5 flex-wrap pb-0.5">
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0 whitespace-nowrap ${badgeToneClass}`}
                >
                  {statusBadge.label}
                </span>
              </div>
            )}

            <h3 className="text-[15px] sm:text-base font-bold text-[#111827] leading-snug break-words group-hover:text-black transition-colors flex items-center gap-1.5 flex-wrap">
              <span>{deceasedName}</span>
              {item.isVerifiedOrganizer && (
                <VerifiedOrganizerBadge size="xs" className="shrink-0" />
              )}
            </h3>

            {deceasedSubline && (
              <div className="text-xs font-medium text-slate-700 leading-snug break-words">
                {deceasedSubline}
              </div>
            )}

            {ageLabel && (
              <div className="text-xs text-slate-500 tabular-nums leading-snug">
                {ageLabel}
              </div>
            )}

            {(displayInteqalDate || formattedTime || displayLocation) && (
              <div className="pt-1.5 mt-1 border-t border-slate-200/80 space-y-1 text-xs text-slate-700">
                {displayInteqalDate && (
                  <div className="flex items-start gap-1.5 min-w-0 leading-snug">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                    <div className="min-w-0 tabular-nums break-words">
                      <span className="font-semibold text-[#263238]">{displayInteqalDate}</span>
                    </div>
                  </div>
                )}

                {formattedTime && (
                  <div className="flex items-start gap-1.5 min-w-0 leading-snug">
                    <Clock className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                    <span className="min-w-0 tabular-nums break-words font-medium text-[#263238]">
                      {formattedTime}
                    </span>
                  </div>
                )}

                {displayLocation && (
                  <a
                    href={buildGraveyardMapsUrl(item)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                    aria-label={`Directions to ${displayLocation}`}
                    className="flex items-start justify-between gap-1.5 min-w-0 rounded-lg -mx-1 px-1 py-0.5 hover:bg-slate-100/80 transition-colors group/loc"
                  >
                    <div className="flex items-start gap-1.5 min-w-0 flex-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                      <span className="min-w-0 flex-1 font-medium text-[#263238] leading-snug line-clamp-2 break-words group-hover/loc:underline">
                        {displayLocation}
                      </span>
                    </div>
                    <Navigation className="w-3.5 h-3.5 text-slate-500 group-hover/loc:text-[#111827] mt-0.5 shrink-0" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        {(expiryLabel || showSamparkBtn) && (
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
            {showSamparkBtn && (
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenContactRequest?.({
                    targetType: 'inteqal',
                    targetId: item.id,
                    targetTitle: `Inteqal: ${deceasedName}`,
                    targetCity: item.city,
                    organizerUid,
                    organizerName: item.applicantName,
                    sober: true,
                  });
                }}
                className="min-h-[34px] px-3 py-1 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold text-[#1F2937] hover:bg-[#1F2937] hover:text-white hover:border-[#1F2937] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                <span>Sampark karein</span>
              </button>
            )}
            {expiryLabel && (
              <div className="text-[11px] text-slate-500 tabular-nums">{expiryLabel}</div>
            )}
          </div>
        )}
      </div>

      <InteqalStrip payload={sharePayload} lang={lang} />
    </article>
  );
}

/**
 * Homepage-Exclusive Sober Inteqal Card (Neutral Grey / Dark Green / Cream, 3:4 Portrait Left).
 */
export function HomeInteqalCard({
  item,
  lang,
  hijriMonthStarts = [],
  onSelect,
  shouldSuppressClick,
  eagerImage = false,
  carouselTrackRef,
  currentUid,
  onOpenContactRequest,
}: {
  item: InteqalAnnouncement;
  lang: LanguageCode;
  hijriMonthStarts?: HijriMonthStartRecord[];
  onSelect: (item: InteqalAnnouncement) => void;
  shouldSuppressClick?: () => boolean;
  eagerImage?: boolean;
  carouselTrackRef?: React.RefObject<HTMLElement | null>;
  currentUid?: string | null;
  onOpenContactRequest?: (target: ContactRequestTarget) => void;
}) {
  const t = TRANSLATIONS[lang];
  const img = resolveInteqalCardImage(item);
  const photoSrc = cleanField(img.cardSrc);
  const [photoFailed, setPhotoFailed] = useState(false);

  useEffect(() => {
    setPhotoFailed(false);
  }, [photoSrc]);

  const deceasedInfo = extractInteqalDeceasedInfo(item, lang);
  const deceasedName = cleanField(deceasedInfo.name) || item.deceasedName;
  const deceasedSubline =
    deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel;

  const inteqalDateClean = cleanField(item.inteqalDate);
  const formattedInteqalDate = inteqalDateClean
    ? formatReadableDate(inteqalDateClean, lang)
    : '';

  const burialDateClean = cleanField(item.burialDate);
  const formattedBurialDate = burialDateClean
    ? formatReadableDate(burialDateClean, lang)
    : '';

  const burialTimeClean = cleanField(item.burialTime);
  const formattedBurialTime = burialTimeClean ? formatTime12h(burialTimeClean) : '';
  const janazaPlaceClean = cleanField(item.janazaPlace);

  const graveyardNameClean = cleanField(item.graveyardName);
  const cityClean = cleanField(item.city);
  const qabristanLabel = [graveyardNameClean, cityClean].filter(Boolean).join(', ');
  const showPhoto = Boolean(photoSrc && !photoFailed);

  const handleActivate = () => {
    if (shouldSuppressClick?.()) return;
    onSelect(item);
  };

  const sharePayload = buildInteqalSharePayload(item, lang, hijriMonthStarts);
  const organizerUid = item.submittedByUid || '';
  const isOwner = Boolean(currentUid && organizerUid && currentUid === organizerUid);
  const contactVisibility = normalizeContactVisibility(item);
  const showSamparkBtn = Boolean(
    onOpenContactRequest && organizerUid && !isOwner && contactVisibility !== 'public'
  );

  const displayInteqalDate = formattedInteqalDate || formattedBurialDate;
  const displayLocation = qabristanLabel || janazaPlaceClean;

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
      className="group relative w-full h-full rounded-2xl border border-slate-300 hover:border-slate-500 bg-[#FFFDF8] shadow-xs hover:shadow-md transition-all cursor-pointer overflow-hidden flex flex-col justify-between select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2937]"
    >
      <div className="p-4 flex-1 flex flex-col justify-center space-y-3">
        {/* Left 3:4 Portrait + Right Identity & 3 Compact Info Lines */}
        <div className="flex flex-row items-start gap-3">
          <div className="w-[104px] sm:w-[116px] shrink-0 self-start">
            <div className="w-full aspect-[3/4] rounded-xl border border-slate-200 bg-slate-100 overflow-hidden">
              {showPhoto ? (
                <LazyCarouselImage
                  src={photoSrc}
                  alt={deceasedName || t.inteqal.menuTitle}
                  eager={eagerImage}
                  scrollRootRef={carouselTrackRef}
                  placeholderClassName="bg-slate-100"
                  onError={() => setPhotoFailed(true)}
                  className="w-full h-full object-cover object-top block"
                />
              ) : (
                <SoberPortraitFallback />
              )}
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-1">
            <h3 className="text-[15px] sm:text-base font-bold text-[#111827] leading-snug break-words group-hover:text-black transition-colors flex items-center gap-1.5 flex-wrap">
              <span>{deceasedName}</span>
              {item.isVerifiedOrganizer && (
                <VerifiedOrganizerBadge size="xs" className="shrink-0" />
              )}
            </h3>

            {deceasedSubline && (
              <div className="text-xs font-medium text-slate-700 break-words leading-snug">
                {deceasedSubline}
              </div>
            )}

            {(displayInteqalDate || formattedBurialTime || displayLocation) && (
              <div className="pt-1.5 mt-1 border-t border-slate-200/80 space-y-1 text-xs text-slate-700">
                {displayInteqalDate && (
                  <div className="flex items-start gap-1.5 min-w-0 leading-snug">
                    <Calendar className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                    <div className="min-w-0 tabular-nums break-words">
                      <span className="font-semibold text-[#263238]">{displayInteqalDate}</span>
                    </div>
                  </div>
                )}

                {formattedBurialTime && (
                  <div className="flex items-start gap-1.5 min-w-0 leading-snug">
                    <Clock className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                    <span className="min-w-0 tabular-nums break-words font-medium text-[#263238]">
                      {formattedBurialTime}
                    </span>
                  </div>
                )}

                {displayLocation && (
                  <a
                    href={buildGraveyardMapsUrl(item)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                    aria-label={`Directions to ${displayLocation}`}
                    className="flex items-start justify-between gap-1.5 min-w-0 rounded-lg -mx-1 px-1 py-0.5 hover:bg-slate-100/80 transition-colors group/loc"
                  >
                    <div className="flex items-start gap-1.5 min-w-0 flex-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                      <span className="min-w-0 flex-1 font-medium text-[#263238] leading-snug line-clamp-2 break-words group-hover/loc:underline">
                        {displayLocation}
                      </span>
                    </div>
                    <Navigation className="w-3.5 h-3.5 text-slate-500 group-hover/loc:text-[#111827] mt-0.5 shrink-0" />
                  </a>
                )}
              </div>
            )}
          </div>
        </div>

        {showSamparkBtn && (
          <div className="pt-2 border-t border-slate-200/75 flex justify-start">
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onOpenContactRequest?.({
                  targetType: 'inteqal',
                  targetId: item.id,
                  targetTitle: `Inteqal: ${deceasedName}`,
                  targetCity: item.city,
                  organizerUid,
                  organizerName: item.applicantName,
                  sober: true,
                });
              }}
              className="min-h-[34px] px-3 py-1 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-[#1F2937] hover:bg-[#1F2937] hover:text-white hover:border-[#1F2937] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span>Sampark karein</span>
            </button>
          </div>
        )}
      </div>

      <InteqalStrip payload={sharePayload} lang={lang} />
    </article>
  );
}

/**
 * Homepage-Exclusive Horizontal Swipeable Inteqal Carousel.
 */
export function HomeInteqalCarousel({
  items,
  lang,
  hijriMonthStarts = [],
  onSelect,
  title,
  viewAllLabel,
  onViewAll,
  currentUid,
  onOpenContactRequest,
}: {
  items: InteqalAnnouncement[];
  lang: LanguageCode;
  hijriMonthStarts?: HijriMonthStartRecord[];
  onSelect: (item: InteqalAnnouncement) => void;
  title?: string;
  viewAllLabel?: string;
  onViewAll?: () => void;
  currentUid?: string | null;
  onOpenContactRequest?: (target: ContactRequestTarget) => void;
}) {
  return (
    <PeekCarousel
      items={items}
      title={title}
      ariaLabel="Inteqal announcements carousel"
      previousLabel="Previous Inteqal card"
      nextLabel="Next Inteqal card"
      cardWidth="86%"
      gap={12}
      sober
      singleFullWidth
      showViewAll={Boolean(onViewAll)}
      viewAllLabel={viewAllLabel}
      onViewAll={onViewAll}
      renderItem={(item, _idx, { trackRef, eagerImage, shouldSuppressClick }) => (
        <HomeInteqalCard
          item={item}
          lang={lang}
          hijriMonthStarts={hijriMonthStarts}
          onSelect={onSelect}
          eagerImage={eagerImage}
          carouselTrackRef={trackRef}
          shouldSuppressClick={shouldSuppressClick}
          currentUid={currentUid}
          onOpenContactRequest={onOpenContactRequest}
        />
      )}
    />
  );
}

function formatInteqalParkingStatus(
  value?: InteqalAnnouncement['parkingAvailability']
): string | null {
  switch (value) {
    case 'available':
      return 'Available';
    case 'limited':
      return 'Limited';
    case 'not_available':
      return 'Not available';
    case 'two_wheeler':
      return 'Limited (Two-Wheeler)';
    case 'two_and_four_wheeler':
      return 'Available (Two & Four-Wheeler)';
    default:
      return null;
  }
}

export function InteqalHeaderMenu({
  item,
  lang,
  isPublisher = false,
  isAdmin = false,
  isSignedIn = false,
  onEdit,
  onDelete,
  onRequireSignIn,
  onSubmitReport,
  onNotify,
}: {
  item: InteqalAnnouncement;
  lang: LanguageCode;
  isPublisher?: boolean;
  isAdmin?: boolean;
  isSignedIn?: boolean;
  onEdit?: (item: InteqalAnnouncement) => void;
  onDelete?: (item: InteqalAnnouncement) => Promise<void>;
  onRequireSignIn?: () => void;
  onSubmitReport?: (reason: ReportReason, details: string) => Promise<{
    autoFlagged: boolean;
    reportCount: number;
  }>;
  onNotify?: (msg: string) => void;
}) {
  const t = TRANSLATIONS[lang];
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const canEdit = isPublisher && (item.status !== 'archived' || isAdmin) && Boolean(onEdit);
  const canDelete = isPublisher && Boolean(onDelete);
  const deceasedName = cleanField(extractInteqalDeceasedInfo(item, lang).name) || item.deceasedName;

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const handleAddToCalendar = () => {
    setMenuOpen(false);
    downloadInteqalIcs(item);
    onNotify?.('Calendar file download ho gayi.');
  };

  const handleSaveImage = async () => {
    setMenuOpen(false);
    const result = await saveInteqalImage(item);
    if (result === 'downloaded') {
      onNotify?.('Image save ho gayi.');
    } else {
      onNotify?.('Image save nahi ho saki.');
    }
  };

  const handleReportClick = () => {
    setMenuOpen(false);
    if (!isSignedIn) {
      onRequireSignIn?.();
      return;
    }
    setReportModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!onDelete) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await onDelete(item);
      setConfirmDeleteOpen(false);
    } catch (err) {
      setDeleteError(
        err instanceof Error && err.message
          ? err.message
          : 'Listing delete nahi ho saki. Dobara koshish karein.'
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div ref={menuRef} className="relative shrink-0">
      <button
        type="button"
        data-compact-icon="true"
        aria-label="More options"
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((prev) => !prev)}
        className="w-10 h-10 min-w-[40px] min-h-[40px] rounded-full bg-transparent hover:bg-[#075B45]/10 text-[#075B45] flex items-center justify-center cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45]"
      >
        <MoreVertical className="w-5 h-5" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1.5 w-52 rounded-2xl border border-slate-200 bg-white shadow-lg py-1.5 z-50 overflow-hidden"
        >
          <button
            type="button"
            role="menuitem"
            onClick={handleAddToCalendar}
            className="w-full min-h-[44px] px-4 py-2.5 text-left text-sm font-medium text-[#111827] hover:bg-slate-50 flex items-center gap-3 cursor-pointer transition-colors"
          >
            <Calendar className="w-4 h-4 text-slate-500 shrink-0" />
            <span>Add to Calendar</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => void handleSaveImage()}
            className="w-full min-h-[44px] px-4 py-2.5 text-left text-sm font-medium text-[#111827] hover:bg-slate-50 flex items-center gap-3 cursor-pointer transition-colors"
          >
            <Download className="w-4 h-4 text-slate-500 shrink-0" />
            <span>Image save karein</span>
          </button>

          {onSubmitReport && (
            <button
              type="button"
              role="menuitem"
              onClick={handleReportClick}
              className="w-full min-h-[44px] px-4 py-2.5 text-left text-sm font-medium text-[#111827] hover:bg-red-50 hover:text-red-700 flex items-center gap-3 cursor-pointer transition-colors"
            >
              <Flag className="w-4 h-4 text-slate-500 shrink-0" />
              <span>Report</span>
            </button>
          )}

          {(canEdit || canDelete) && (
            <>
              <div className="my-1 border-t border-slate-200" />
              {canEdit && onEdit && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit(item);
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 text-left text-sm font-medium text-[#111827] hover:bg-slate-50 flex items-center gap-3 cursor-pointer transition-colors"
                >
                  <Pencil className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>{t.actions.edit}</span>
                </button>
              )}

              {canDelete && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setDeleteError(null);
                    setConfirmDeleteOpen(true);
                  }}
                  className="w-full min-h-[44px] px-4 py-2.5 text-left text-sm font-medium text-red-700 hover:bg-red-50 flex items-center gap-3 cursor-pointer transition-colors"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>{t.actions.delete}</span>
                </button>
              )}
            </>
          )}
        </div>
      )}

      {onSubmitReport && (
        <ReportListingModal
          isOpen={reportModalOpen}
          targetTitle={deceasedName || t.inteqal.menuTitle}
          targetType="inteqal"
          lang={lang}
          isSignedIn={isSignedIn}
          onRequireSignIn={() => onRequireSignIn?.()}
          onClose={() => setReportModalOpen(false)}
          onSubmitReport={onSubmitReport}
        />
      )}

      {canDelete && (
        <DeleteConfirmationDialog
          isOpen={confirmDeleteOpen}
          title={t.actions.delete}
          itemTitle={deceasedName || t.inteqal.menuTitle}
          confirmLabel="Yes, Delete"
          cancelLabel="Cancel"
          isDeleting={deleting}
          errorMessage={deleteError}
          onCancel={() => {
            setConfirmDeleteOpen(false);
            setDeleteError(null);
          }}
          onConfirm={() => void handleConfirmDelete()}
        />
      )}
    </div>
  );
}

export function InteqalDetailView({
  item,
  lang,
  hijriMonthStarts = [],
  isPublisher = false,
  isAdmin = false,
  isSignedIn = false,
  outgoingContactRequests = [],
  onOpenContactRequest,
  onRequireSignIn,
}: {
  item: InteqalAnnouncement;
  lang: LanguageCode;
  hijriMonthStarts?: HijriMonthStartRecord[];
  isPublisher?: boolean;
  isAdmin?: boolean;
  isSignedIn?: boolean;
  outgoingContactRequests?: ContactRequestRecord[];
  onOpenContactRequest?: (target: ContactRequestTarget) => void;
  onRequireSignIn?: () => void;
}) {
  const t = TRANSLATIONS[lang];
  const [prayerGuideOpen, setPrayerGuideOpen] = useState(false);
  const [profilePhotoFailed, setProfilePhotoFailed] = useState(false);
  const [resolvedContact, setResolvedContact] = useState('');
  const [loadingContact, setLoadingContact] = useState(false);
  const guidePanelId = useId();

  const img = resolveInteqalCardImage(item);
  const photoSrc = cleanField(img.detailSrc || img.cardSrc);

  const contactVisibility = normalizeContactVisibility(item);
  const canAccessPrivateContact = canViewerAccessPrivateContact({
    visibility: contactVisibility,
    isOwner: isPublisher,
    isAdmin,
    isSignedIn,
    targetType: 'inteqal',
  });

  useEffect(() => {
    setPrayerGuideOpen(false);
    setProfilePhotoFailed(false);
  }, [item.id, photoSrc]);

  useEffect(() => {
    let cancelled = false;
    if (!canAccessPrivateContact || !item.id) {
      setResolvedContact('');
      setLoadingContact(false);
      return;
    }
    const cached = getCachedListingPrivateContact('inteqal', item.id);
    if (typeof cached === 'string') {
      setResolvedContact(cached);
    }
    setLoadingContact(cached === undefined);
    void fetchListingPrivateContact('inteqal', item.id, {
      legacyFallback: item.applicantContact,
    })
      .then((num) => {
        if (!cancelled) setResolvedContact(num || '');
      })
      .finally(() => {
        if (!cancelled) setLoadingContact(false);
      });
    return () => {
      cancelled = true;
    };
  }, [canAccessPrivateContact, item.id, item.applicantContact]);

  const sharedContactReq = outgoingContactRequests.find(
    (r) =>
      r.targetType === 'inteqal' &&
      r.targetId === item.id &&
      r.contactShared &&
      Boolean(r.sharedContactNumber)
  );
  const effectiveContact = cleanField(resolvedContact || sharedContactReq?.sharedContactNumber || '');
  const familyAllowedNumber = Boolean(
    effectiveContact && (contactVisibility === 'public' || Boolean(sharedContactReq))
  );

  const deceasedInfo = extractInteqalDeceasedInfo(item, lang);
  const deceasedName = cleanField(deceasedInfo.name) || item.deceasedName;
  const fatherName = cleanField(deceasedInfo.fatherName);
  const deceasedSubline =
    deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel;
  const ageLabel = formatAgeLabel(item.age, lang);
  const optionalDemise = item as InteqalAnnouncement & {
    demiseDate?: string;
    dateOfDemise?: string;
  };
  const demiseDateClean = cleanField(
    item.inteqalDate || optionalDemise.demiseDate || optionalDemise.dateOfDemise
  );
  const cityClean = cleanField(item.city);
  const burialDateClean = cleanField(item.burialDate);
  const burialTimeClean = cleanField(item.burialTime);
  const janazaPlaceClean = cleanField(item.janazaPlace);
  const applicantName = cleanField(item.applicantName);
  const applicantRelation = cleanField(item.applicantRelation);
  const organizerUid = item.submittedByUid || '';
  const canRequestContact = Boolean(
    !isPublisher && !isAdmin && organizerUid && onOpenContactRequest
  );
  const showContactSection = Boolean(
    applicantName ||
      effectiveContact ||
      loadingContact ||
      isPublisher ||
      isAdmin ||
      canRequestContact ||
      (contactVisibility === 'public' && !isSignedIn)
  );
  const graveyardName = cleanField(item.graveyardName);
  const graveyardLocation = cleanField(item.graveyardLocation);
  const condolenceNotice = cleanField(item.condolenceNotice);
  const parkingStatusLabel = formatInteqalParkingStatus(item.parkingAvailability);
  const parkingNoteClean = cleanField(item.parkingNote);
  const showParkingSection = Boolean(parkingStatusLabel || parkingNoteClean);

  const formattedTime = burialTimeClean ? formatTime12h(burialTimeClean) : '';
  const formattedBurialDate = burialDateClean ? formatReadableDate(burialDateClean, lang) : '';
  const hijriBurialDate = burialDateClean
    ? formatIndianHijriDateLabel(burialDateClean, hijriMonthStarts, lang)
    : '';
  const formattedDemiseDate = demiseDateClean ? formatReadableDate(demiseDateClean, lang) : '';
  const hijriDemiseDate = demiseDateClean
    ? formatIndianHijriDateLabel(demiseDateClean, hijriMonthStarts, lang)
    : '';
  const expiryMs = getInteqalExpiryMs(item);
  const expired = isInteqalExpired(item);
  const showProfilePhoto = Boolean(photoSrc && !profilePhotoFailed);
  const sharePayload = buildInteqalSharePayload(item, lang, hijriMonthStarts);

  const handleOpenSampark = () => {
    if (!onOpenContactRequest || !organizerUid) return;
    onOpenContactRequest({
      targetType: 'inteqal',
      targetId: item.id,
      targetTitle: `Inteqal: ${deceasedName}`,
      targetCity: item.city,
      organizerUid,
      organizerName: applicantName || undefined,
      sober: true,
    });
  };

  const hasInfoCard = Boolean(
    formattedBurialDate || formattedTime || formattedDemiseDate || janazaPlaceClean || showContactSection
  );
  const hasLocationSection = Boolean(graveyardName || graveyardLocation || cityClean);

  return (
    <div className="max-w-3xl mx-auto space-y-3">
      {/* Publisher Expired Notice Banner */}
      {expired && (
        <div className="p-4 rounded-2xl bg-slate-100 border border-slate-300 flex items-start gap-3 text-xs sm:text-sm text-[#263238] shadow-xs">
          <AlertCircle className="w-5 h-5 text-slate-600 shrink-0 mt-0.5" />
          <div className="space-y-1 min-w-0">
            <div className="font-semibold text-[#263238]">
              This Inteqal listing has expired and is hidden from public listings and search.
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isAdmin && expiryMs !== null
                ? `Public visibility ended at ${formatIstDateTimeLabel(expiryMs)} (24 hours after the scheduled Namaz-e-Janaza). `
                : 'Janaza ke 24 ghante baad tak live. '}
              {isPublisher
                ? 'Upar ⋮ menu se Edit karke date/time update kar sakte hain.'
                : ''}
            </p>
          </div>
        </div>
      )}

      {/* 1. MAIN CARD: 3:4 Photo Left + Name / Father / Age / City / Optional Call + Reusable InteqalStrip */}
      <section className="rounded-2xl border border-slate-300 bg-white shadow-xs overflow-hidden">
        <div className="p-4 flex flex-row items-start gap-4">
          {/* Left: 3:4 Portrait Photograph */}
          <div className="w-[104px] min-[380px]:w-[116px] sm:w-[132px] shrink-0">
            <div className="w-full aspect-[3/4] rounded-xl border border-slate-200 bg-slate-100 overflow-hidden shadow-xs">
              {showProfilePhoto ? (
                <img
                  src={photoSrc}
                  alt={deceasedName || t.inteqal.menuTitle}
                  loading="eager"
                  referrerPolicy="no-referrer"
                  onError={() => setProfilePhotoFailed(true)}
                  className="w-full h-full object-cover object-top block"
                />
              ) : (
                <SoberPortraitFallback />
              )}
            </div>
          </div>

          {/* Right: Name, Father Name, Age (no gender), City & Call (only when allowed) */}
          <div className="flex-1 min-w-0 space-y-1.5">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h1 className="text-lg sm:text-2xl font-bold text-[#111827] leading-snug break-words text-balance">
                {deceasedName}
              </h1>
              {item.isVerifiedOrganizer && <VerifiedOrganizerBadge size="sm" />}
            </div>

            {deceasedSubline && (
              <div className="text-sm font-medium text-slate-700 leading-snug break-words">
                {deceasedSubline}
              </div>
            )}

            {ageLabel && (
              <div className="text-xs sm:text-sm text-slate-600 tabular-nums leading-snug">
                {ageLabel}
              </div>
            )}

            {cityClean && (
              <div className="pt-1 flex items-center gap-1.5 text-xs sm:text-sm text-slate-700">
                <MapPin className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                <span className="font-medium break-words">{cityClean}</span>
              </div>
            )}

            {familyAllowedNumber && (
              <div className="pt-2">
                <a
                  href={`tel:${effectiveContact}`}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1F2937] hover:bg-[#111827] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap transition-colors"
                >
                  <Phone className="w-4 h-4 shrink-0" />
                  <span>Call</span>
                </a>
              </div>
            )}
          </div>
        </div>

        <InteqalStrip payload={sharePayload} lang={lang} />
      </section>

      {/* 2. INFO CARD: 2 Equal Columns (auto-stacks only when space is tight) + Family Contact */}
      {hasInfoCard && (
        <section className="rounded-2xl border border-slate-300 bg-white shadow-xs overflow-hidden">
          {(formattedBurialDate || formattedTime) && (
            <div className="su-two-col p-4">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5 su-info-label">
                  <Calendar className="w-5 h-5 text-slate-400 shrink-0" />
                  <span className="break-words">Tadfeen Date</span>
                </div>
                <div className="su-info-value text-[#111827] tabular-nums">
                  {formattedBurialDate || '—'}
                </div>
                {hijriBurialDate && (
                  <div className="su-info-sub tabular-nums">
                    {hijriBurialDate}
                  </div>
                )}
              </div>

              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5 su-info-label">
                  <Clock className="w-5 h-5 text-slate-400 shrink-0" />
                  <span className="break-words">Burial Time (Namaz-e-Janaza)</span>
                </div>
                <div className="su-info-value text-[#111827] tabular-nums">
                  {formattedTime || '—'}
                </div>
              </div>
            </div>
          )}

          {(formattedDemiseDate || janazaPlaceClean) && (
            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 bg-slate-50/60 flex flex-wrap items-start gap-x-6 gap-y-2 text-xs">
              {formattedDemiseDate && (
                <div className="min-w-0">
                  <span className="text-slate-500">Inteqal Date: </span>
                  <span className="font-semibold text-[#263238] tabular-nums">
                    {formattedDemiseDate}
                  </span>
                  {hijriDemiseDate && (
                    <span className="text-slate-500"> ({hijriDemiseDate})</span>
                  )}
                </div>
              )}
              {janazaPlaceClean && (
                <div className="min-w-0">
                  <span className="text-slate-500">Janaza Place: </span>
                  <span className="font-semibold text-[#263238] break-words">
                    {janazaPlaceClean}
                  </span>
                </div>
              )}
            </div>
          )}

          {showContactSection && (
            <div className="p-4 sm:p-5 border-t border-slate-200 space-y-1.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>Family Contact</span>
              </div>

              {applicantName && (
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="text-sm sm:text-base font-bold text-[#111827] break-words">
                    {applicantName}
                  </span>
                  {applicantRelation && (
                    <span className="text-xs sm:text-sm font-medium text-slate-500 break-words">
                      ({applicantRelation})
                    </span>
                  )}
                </div>
              )}

              {loadingContact ? (
                <div className="text-xs text-slate-500">Loading...</div>
              ) : effectiveContact ? (
                <div className="space-y-0.5">
                  <a
                    href={`tel:${effectiveContact}`}
                    className="inline-flex items-center min-h-[34px] text-sm sm:text-base font-semibold text-[#111827] hover:underline tabular-nums break-all"
                  >
                    {effectiveContact}
                  </a>
                  {sharedContactReq && !canAccessPrivateContact && (
                    <div className="text-[11px] font-medium text-[#075B45]">
                      Family dwara share kiya gaya
                    </div>
                  )}
                  {(isPublisher || isAdmin) && (
                    <div className="text-[11px] text-slate-500">
                      Privacy: {getContactVisibilityLabel(contactVisibility, lang)}
                    </div>
                  )}
                </div>
              ) : isPublisher || isAdmin ? (
                <div className="text-xs text-slate-500">
                  Koi number save nahi ({getContactVisibilityLabel(contactVisibility, lang)})
                </div>
              ) : contactVisibility === 'public' && !isSignedIn ? (
                <div className="pt-0.5 flex flex-wrap items-center gap-2.5">
                  <p className="text-xs text-slate-600">
                    Number dekhne ke liye sign in karein.
                  </p>
                  {onRequireSignIn && (
                    <button
                      type="button"
                      onClick={onRequireSignIn}
                      className="min-h-[36px] px-3.5 py-1.5 rounded-xl bg-[#1F2937] text-white text-xs font-semibold hover:bg-[#111827] cursor-pointer"
                    >
                      Sign In Karein
                    </button>
                  )}
                </div>
              ) : canRequestContact ? (
                <div className="pt-0.5 flex flex-wrap items-center gap-2.5">
                  <p className="text-xs text-slate-600">
                    Privacy ke liye number chhupa hua hai.
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenSampark}
                    className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-300 bg-slate-50 hover:bg-[#1F2937] hover:text-white hover:border-[#1F2937] text-xs font-semibold text-[#111827] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                    <span>Sampark karein</span>
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </section>
      )}

      {/* 3. MAP CARD: Qabristan Name, Address, Map, Get Direction & Parking */}
      {hasLocationSection && (
        <section className="rounded-2xl border border-slate-300 bg-white shadow-xs overflow-hidden">
          <div className="p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <MapPin className="w-5 h-5 text-[#1F2937] shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-0.5">
                {graveyardName && (
                  <h2 className="su-section-title text-[#111827] break-words">
                    {graveyardName}
                  </h2>
                )}
                {(graveyardLocation || cityClean) && (
                  <p className="su-info-sub">
                    {[graveyardLocation, cityClean].filter(Boolean).join(', ')}
                  </p>
                )}
              </div>
            </div>

            <div className="w-full aspect-[16/10] sm:aspect-[16/9] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
              <iframe
                title={`Map for ${graveyardName || cityClean}`}
                loading="lazy"
                className="w-full h-full border-0 block"
                src={`https://maps.google.com/maps?q=${encodeURIComponent(
                  [graveyardName, graveyardLocation, cityClean].filter(Boolean).join(', ')
                )}&t=&z=14&ie=UTF8&iwloc=&output=embed`}
              />
            </div>

            <a
              href={buildGraveyardMapsUrl(item)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-[#1F2937] text-white text-sm font-semibold hover:bg-[#111827] transition-colors cursor-pointer"
            >
              <Navigation className="w-5 h-5 shrink-0" />
              <span>Get Direction</span>
            </a>
          </div>

          {showParkingSection && (
            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50/70 flex items-start gap-2.5">
              <Car className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" />
              <div className="min-w-0 space-y-0.5">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="su-info-label">Parking:</span>
                  {parkingStatusLabel && (
                    <span className="su-info-value text-[#111827]">{parkingStatusLabel}</span>
                  )}
                </div>
                {parkingNoteClean && (
                  <p className="su-info-sub">{parkingNoteClean}</p>
                )}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 4. Announcement & Condolence Notice Card */}
      {condolenceNotice && (
        <section className="rounded-2xl border border-slate-300 bg-[#FAF7F0] shadow-xs p-4 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
            <FileText className="w-5 h-5 text-[#1F2937] shrink-0" />
            <h2 className="su-section-title text-[#111827]">
              {t.inteqal.condolenceNotice}
            </h2>
          </div>
          <p className="text-sm sm:text-[15px] text-[#263238] leading-relaxed whitespace-pre-line break-words">
            {condolenceNotice}
          </p>
        </section>
      )}

      {/* 5. Namaz-e-Wehshat Request (shown only on published Inteqal detail page) */}
      {item.status === 'published' &&
        item.moderationStatus !== 'pending' &&
        item.moderationStatus !== 'rejected' && (
          <section className="rounded-xl border border-slate-300 bg-slate-100 px-4 py-3 shadow-xs">
            <p className="text-xs sm:text-sm font-medium text-[#1F2937] leading-relaxed break-words">
              Dafn ki pehli raat Namaz-e-Wehshat aur Surah Fatiha ki guzarish hai.
            </p>
          </section>
        )}

      {/* 6. Collapsible Namaz-e-Wehshat Prayer Guide Accordion */}
      <section className="rounded-2xl border border-slate-300 bg-white shadow-xs overflow-hidden">
        <button
          type="button"
          onClick={() => setPrayerGuideOpen((prev) => !prev)}
          aria-expanded={prayerGuideOpen}
          aria-controls={guidePanelId}
          className="w-full p-4 sm:p-5 text-left flex items-start sm:items-center justify-between gap-3 hover:bg-slate-50 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1F2937] min-h-[68px]"
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
            <div className="w-10 h-10 rounded-xl bg-slate-100 border border-slate-300 text-[#1F2937] flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
              <BookOpen className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <h2 className="text-sm sm:text-base font-bold text-[#111827] leading-snug break-words">
                How to Recite Namaz-e-Wehshat
              </h2>
              <p className="text-xs sm:text-sm text-slate-600">
                Prayer guide · Step-by-step instructions
              </p>
              <div className="pt-1 sm:hidden">
                <span className="text-xs font-semibold text-[#1F2937]">
                  {prayerGuideOpen ? 'Hide Prayer Instructions' : 'View Prayer Instructions'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 pt-0.5 sm:pt-0">
            <span className="hidden sm:inline text-xs font-semibold text-[#1F2937] whitespace-nowrap">
              {prayerGuideOpen ? 'Hide Prayer Instructions' : 'View Prayer Instructions'}
            </span>
            <span className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-300 text-[#1F2937] flex items-center justify-center shrink-0">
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
            <div className="px-4 pb-5 pt-2 sm:px-6 sm:pb-6 border-t border-slate-200 space-y-5">
              <div className="space-y-2 text-sm text-[#263238] leading-relaxed pt-2">
                <h3 className="text-sm sm:text-base font-semibold text-[#111827]">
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

              <div aria-hidden="true" className="h-[1px] w-full bg-slate-200" />

              <div className="space-y-3 text-sm text-[#263238] leading-relaxed">
                <h3 className="text-sm sm:text-base font-semibold text-[#111827]">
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
                    <ul className="space-y-1.5 pl-4 text-slate-600">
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
                    <ul className="space-y-1.5 pl-4 text-slate-600">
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

              <div aria-hidden="true" className="h-[1px] w-full bg-slate-200" />

              <div className="space-y-2.5 text-sm text-[#263238] leading-relaxed">
                <h3 className="text-sm sm:text-base font-semibold text-[#111827]">
                  Post-Prayer Supplication
                </h3>
                <p>
                  After Salaam, recite the salawat to gift the reward of the prayer, inserting the
                  deceased person&apos;s name (and their father&apos;s name) where indicated:
                </p>
                <div className="rounded-2xl bg-[#FAF7F0] border border-slate-200 p-4 text-xs sm:text-sm font-medium text-[#263238] space-y-2.5">
                  <p className="italic leading-relaxed break-words">
                    Allahumma salli &apos;ala Muhammadin wa ali Muhammad, wab&apos;ath thawabaha
                    ila qabri dhalikal mayyit [Name of deceased bin Father&apos;s name].
                  </p>
                  {deceasedName && (
                    <p className="text-xs sm:text-sm text-[#1F2937] font-medium border-t border-slate-200 pt-2.5 leading-relaxed break-words">
                      For {deceasedName}: Allahumma salli &apos;ala Muhammadin wa ali Muhammad,
                      wab&apos;ath thawabaha ila qabri dhalikal mayyit{' '}
                      <span className="font-semibold text-[#111827]">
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
    </div>
  );
}

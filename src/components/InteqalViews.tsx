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
import { Button, Card, EventMetaRow, Heading, Icon, InfoRow, SectionHeader, Text } from './ui';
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
import { PhotoLightboxModal } from './PhotoLightboxModal';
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
    <div className="w-full h-full bg-mourning-tint text-mourning-muted flex flex-col items-center justify-center p-2 text-center">
      <Icon icon={User} size="md" />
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
  const t = TRANSLATIONS[lang];
  const cardImg = resolveInteqalCardImage(item);
  const cardPhotoSrc = cleanField(cardImg.cardSrc);
  const deceasedInfo = extractInteqalDeceasedInfo(item, lang);
  const deceasedName = cleanField(deceasedInfo.name) || item.deceasedName;
  const deceasedSubline =
    deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel;
  const ageLabel = formatAgeLabel(item.age, lang);

  const inteqalDateClean = cleanField(item.inteqalDate);
  const burialDateClean = cleanField(item.burialDate);
  const primaryDateClean = inteqalDateClean || burialDateClean;
  const displayInteqalDate = primaryDateClean
    ? formatReadableDate(primaryDateClean, lang)
    : '';
  const hijriPrimaryDate = primaryDateClean
    ? formatIndianHijriDateLabel(primaryDateClean, hijriMonthStarts, lang)
    : '';
  const sublineWithAge = [deceasedSubline, ageLabel].filter(Boolean).join(' · ');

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
      className="group w-full bg-mourning-surface rounded-2xl border border-mourning-border shadow-xs overflow-hidden hover:border-mourning transition-all cursor-pointer flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-mourning"
    >
      <div className="ds-card-pad flex flex-col gap-2">
        {/* Left 38% 3:4 Portrait + Right Identity & 3 Compact Info Lines */}
        <div className="flex flex-row items-start gap-3">
          <div className="w-[38%] shrink-0 self-start">
            <div className="w-full aspect-[3/4] rounded-xl border border-mourning-border bg-slate-200 overflow-hidden">
              {cardPhotoSrc ? (
                <ResilientImage
                  src={cardPhotoSrc}
                  alt={deceasedName}
                  fallbackTitle={deceasedName}
                  soberFallback
                  loading="lazy"
                  className="w-full h-full object-cover object-top block"
                />
              ) : (
                <SoberPortraitFallback />
              )}
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-1">
            {statusBadge && (
              <div className="flex items-center gap-2 flex-wrap pb-0.5">
                <span
                  className={`px-2 py-0.5 rounded-md ds-caption font-semibold shrink-0 whitespace-nowrap ${badgeToneClass}`}
                >
                  {statusBadge.label}
                </span>
              </div>
            )}

            <div className="flex items-center gap-1.5 min-w-0">
              <Heading
                level={3}
                tone="mourning"
                className="truncate min-w-0 group-hover:text-mourning-deep transition-colors"
              >
                {deceasedName}
              </Heading>
              {item.isVerifiedOrganizer && (
                <VerifiedOrganizerBadge size="xs" className="shrink-0" />
              )}
            </div>

            {sublineWithAge && (
              <Text variant="label" className="font-normal text-mourning-muted truncate tabular-nums">
                {sublineWithAge}
              </Text>
            )}

            {(displayInteqalDate || formattedTime || displayLocation) && (
              <div className="pt-1.5 mt-1 border-t border-mourning-border space-y-1.5">
                {displayInteqalDate && (
                  <EventMetaRow
                    icon={Calendar}
                    text={displayInteqalDate}
                    sub={hijriPrimaryDate || undefined}
                    singleLine
                    tabular
                    tone="mourning"
                    iconTone="mourning"
                  />
                )}

                {formattedTime && (
                  <EventMetaRow
                    icon={Clock}
                    text={formattedTime}
                    singleLine
                    tabular
                    tone="mourning"
                  />
                )}

                {displayLocation && (
                  <EventMetaRow
                    icon={MapPin}
                    text={displayLocation}
                    singleLine
                    tone="mourning"
                    directionsHref={buildGraveyardMapsUrl(item)}
                    directionsAriaLabel={`Directions to ${displayLocation}`}
                  />
                )}
              </div>
            )}
          </div>
        </div>

        {(expiryLabel || showSamparkBtn) && (
          <div className="pt-2 border-t border-mourning-border/60 flex flex-wrap items-center justify-between gap-2">
            {showSamparkBtn && (
              <Button
                variant="mourning-outline"
                icon={MessageSquare}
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
              >
                {t.contactPrivacy.contactButton}
              </Button>
            )}
            {expiryLabel && (
              <Text variant="caption" className="text-mourning-muted tabular-nums">
                {expiryLabel}
              </Text>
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
  const ageLabel = formatAgeLabel(item.age, lang);
  const sublineWithAge = [deceasedSubline, ageLabel].filter(Boolean).join(' · ');

  const inteqalDateClean = cleanField(item.inteqalDate);
  const burialDateClean = cleanField(item.burialDate);
  const primaryDateClean = inteqalDateClean || burialDateClean;
  const displayInteqalDate = primaryDateClean
    ? formatReadableDate(primaryDateClean, lang)
    : '';
  const hijriPrimaryDate = primaryDateClean
    ? formatIndianHijriDateLabel(primaryDateClean, hijriMonthStarts, lang)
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
      className="group relative w-full rounded-2xl border border-mourning-border hover:border-mourning bg-mourning-surface shadow-xs transition-all cursor-pointer overflow-hidden flex flex-col select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-mourning"
    >
      <div className="ds-card-pad flex flex-col gap-2">
        {/* Left 38% 3:4 Portrait + Right Identity & 3 Compact Info Lines */}
        <div className="flex flex-row items-start gap-3">
          <div className="w-[38%] shrink-0 self-start">
            <div className="w-full aspect-[3/4] rounded-xl border border-mourning-border bg-slate-200 overflow-hidden">
              {showPhoto ? (
                <LazyCarouselImage
                  src={photoSrc}
                  alt={deceasedName || t.inteqal.menuTitle}
                  eager={eagerImage}
                  scrollRootRef={carouselTrackRef}
                  placeholderClassName="bg-slate-200"
                  onError={() => setPhotoFailed(true)}
                  className="w-full h-full object-cover object-top block"
                />
              ) : (
                <SoberPortraitFallback />
              )}
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <Heading
                level={3}
                tone="mourning"
                className="truncate min-w-0 group-hover:text-mourning-deep transition-colors"
              >
                {deceasedName}
              </Heading>
              {item.isVerifiedOrganizer && (
                <VerifiedOrganizerBadge size="xs" className="shrink-0" />
              )}
            </div>

            {sublineWithAge && (
              <Text variant="label" className="font-normal text-mourning-muted truncate tabular-nums">
                {sublineWithAge}
              </Text>
            )}

            {(displayInteqalDate || formattedBurialTime || displayLocation) && (
              <div className="pt-1.5 mt-1 border-t border-mourning-border space-y-1.5">
                {displayInteqalDate && (
                  <EventMetaRow
                    icon={Calendar}
                    text={displayInteqalDate}
                    sub={hijriPrimaryDate || undefined}
                    singleLine
                    tabular
                    tone="mourning"
                    iconTone="mourning"
                  />
                )}

                {formattedBurialTime && (
                  <EventMetaRow
                    icon={Clock}
                    text={formattedBurialTime}
                    singleLine
                    tabular
                    tone="mourning"
                  />
                )}

                {displayLocation && (
                  <EventMetaRow
                    icon={MapPin}
                    text={displayLocation}
                    singleLine
                    tone="mourning"
                    directionsHref={buildGraveyardMapsUrl(item)}
                    directionsAriaLabel={`Directions to ${displayLocation}`}
                  />
                )}
              </div>
            )}
          </div>
        </div>

        {showSamparkBtn && (
          <div className="pt-2 border-t border-mourning-border/60 flex justify-start">
            <Button
              variant="mourning-outline"
              icon={MessageSquare}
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
            >
              {t.contactPrivacy.contactButton}
            </Button>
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
    onNotify?.(t.commonMisc.calendarFileDownloaded);
  };

  const handleSaveImage = async () => {
    setMenuOpen(false);
    const result = await saveInteqalImage(item);
    if (result === 'downloaded') {
      onNotify?.(t.commonMisc.imageSaved);
    } else {
      onNotify?.(t.commonMisc.imageSaveFailed);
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
        err instanceof Error && err.message ? err.message : t.commonMisc.deleteFailed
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
        className="w-12 h-12 min-w-12 min-h-12 rounded-full bg-transparent hover:bg-primary/10 text-primary flex items-center justify-center cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Icon icon={MoreVertical} size="lg" />
      </button>

      {menuOpen && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-1.5 w-52 rounded-2xl border border-border-neutral bg-surface shadow-lg py-1.5 z-50 overflow-hidden"
        >
          <button
            type="button"
            role="menuitem"
            onClick={handleAddToCalendar}
            className="w-full min-h-12 px-4 py-2.5 text-left text-sm font-medium text-text-primary hover:bg-surface-subtle flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Icon icon={Calendar} size="md" className="text-mourning-muted" />
            <span>Add to Calendar</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => void handleSaveImage()}
            className="w-full min-h-12 px-4 py-2.5 text-left text-sm font-medium text-text-primary hover:bg-surface-subtle flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Icon icon={Download} size="md" className="text-mourning-muted" />
            <span>{t.commonMisc.saveImage}</span>
          </button>

          {onSubmitReport && (
            <button
              type="button"
              role="menuitem"
              onClick={handleReportClick}
              className="w-full min-h-12 px-4 py-2.5 text-left text-sm font-medium text-text-primary hover:bg-danger-soft hover:text-danger flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Icon icon={Flag} size="md" className="text-mourning-muted" />
              <span>Report</span>
            </button>
          )}

          {(canEdit || canDelete) && (
            <>
              <div className="my-1 border-t border-border-neutral" />
              {canEdit && onEdit && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    onEdit(item);
                  }}
                  className="w-full min-h-12 px-4 py-2.5 text-left text-sm font-medium text-text-primary hover:bg-surface-subtle flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Icon icon={Pencil} size="md" className="text-mourning-muted" />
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
                  className="w-full min-h-12 px-4 py-2.5 text-left text-sm font-medium text-danger hover:bg-danger-soft flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Icon icon={Trash2} size="md" />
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
  const [photoViewerOpen, setPhotoViewerOpen] = useState(false);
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
    setPhotoViewerOpen(false);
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
        <div className="p-4 rounded-2xl bg-slate-100 border border-slate-300 flex items-start gap-3 text-xs sm:text-sm text-text-primary shadow-xs">
          <Icon icon={AlertCircle} size="md" className="text-slate-600 mt-0.5" />
          <div className="space-y-1 min-w-0">
            <div className="font-semibold text-text-primary">
              This Inteqal listing has expired and is hidden from public listings and search.
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {isAdmin && expiryMs !== null
                ? `Public visibility ended at ${formatIstDateTimeLabel(expiryMs)} (24 hours after the scheduled Namaz-e-Janaza). `
                : `${t.inteqalForm.liveFor24hAfterJanaza}. `}
              {isPublisher
                ? ''
                : ''}
            </p>
          </div>
        </div>
      )}

      {/* 1. MAIN CARD: ~45% 3:4 Photo Left (tap to zoom) + Full Name / S/o / Age / City / Optional Call + InteqalStrip */}
      <Card variant="mourning" as="section" noPadding className="overflow-hidden">
        <div className="p-4 flex flex-row items-start gap-4">
          {/* Left: Prominent 3:4 Portrait Photograph (~45% width on mobile, capped on desktop) */}
          <div className="w-[45%] max-w-[220px] sm:max-w-[240px] shrink-0">
            {showProfilePhoto ? (
              <button
                type="button"
                onClick={() => setPhotoViewerOpen(true)}
                aria-label={`View photo of ${deceasedName}`}
                className="w-full aspect-[3/4] rounded-xl border border-mourning-border bg-slate-200 overflow-hidden block cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-mourning"
              >
                <ResilientImage
                  src={photoSrc}
                  alt={deceasedName || t.inteqal.menuTitle}
                  soberFallback
                  loading="eager"
                  className="w-full h-full object-cover object-top block"
                />
              </button>
            ) : (
              <div className="w-full aspect-[3/4] rounded-xl border border-mourning-border bg-mourning-tint overflow-hidden">
                <SoberPortraitFallback />
              </div>
            )}
          </div>

          {/* Right: Full Name (wraps), Father Name, Age, City & Call (only when allowed) */}
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex items-start gap-2 flex-wrap">
              <Heading level={3} tone="mourning" className="break-words text-balance">
                {deceasedName}
              </Heading>
              {item.isVerifiedOrganizer && <VerifiedOrganizerBadge size="sm" />}
            </div>

            {deceasedSubline && (
              <Text variant="label" className="font-normal text-mourning-muted break-words">
                {deceasedSubline}
              </Text>
            )}

            {ageLabel && (
              <Text variant="label" className="font-normal text-mourning-muted tabular-nums">
                {ageLabel}
              </Text>
            )}

            {cityClean && (
              <div className="pt-1">
                <EventMetaRow
                  icon={MapPin}
                  text={cityClean}
                  tone="mourning"
                />
              </div>
            )}

            {familyAllowedNumber && (
              <div className="pt-2">
                <a
                  href={`tel:${effectiveContact}`}
                  className="min-h-12 px-4 rounded-xl bg-mourning hover:bg-mourning-deep text-mourning-surface ds-btn-text inline-flex items-center justify-center gap-2 whitespace-nowrap transition-colors"
                >
                  <Icon icon={Phone} size="md" />
                  <span>{t.contactPrivacy.contactButton}</span>
                </a>
              </div>
            )}
          </div>
        </div>

        <InteqalStrip payload={sharePayload} lang={lang} />
      </Card>

      {/* 2. INFO CARD: 2 Equal Columns (top-aligned, single-line labels) + Family Contact */}
      {hasInfoCard && (
        <Card variant="mourning" as="section" noPadding className="overflow-hidden">
          {(formattedBurialDate || formattedTime) && (
            <div className="su-two-col p-4">
              <InfoRow
                icon={Calendar}
                label={t.inteqal.burialDate}
                value={formattedBurialDate || '—'}
                sub={hijriBurialDate || undefined}
                tone="mourning"
                singleLineLabel
              />
              <InfoRow
                icon={Clock}
                label={t.inteqal.burialTime}
                value={formattedTime || '—'}
                tone="mourning"
                singleLineLabel
              />
            </div>
          )}

          {(formattedDemiseDate || janazaPlaceClean) && (
            <div className="px-4 py-3 border-t border-mourning-border bg-mourning-tint/70 su-two-col">
              {formattedDemiseDate && (
                <InfoRow
                  icon={Calendar}
                  label="Inteqal Date"
                  value={formattedDemiseDate}
                  sub={hijriDemiseDate || undefined}
                  tone="mourning"
                />
              )}
              {janazaPlaceClean && (
                <InfoRow
                  icon={MapPin}
                  label="Janaza Place"
                  value={janazaPlaceClean}
                  tone="mourning"
                />
              )}
            </div>
          )}

          {showContactSection && (
            <div className="p-4 border-t border-mourning-border space-y-2">
              <InfoRow
                icon={Phone}
                label={t.details.contact}
                value={
                  applicantName ? (
                    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span>{applicantName}</span>
                      {applicantRelation && (
                        <Text variant="caption" as="span" className="text-mourning-muted">
                          ({applicantRelation})
                        </Text>
                      )}
                    </span>
                  ) : undefined
                }
                tone="mourning"
              />

              {loadingContact ? (
                <Text variant="caption" className="text-mourning-muted ps-7">Loading...</Text>
              ) : effectiveContact ? (
                <div className="space-y-1 ps-7">
                  <a
                    href={`tel:${effectiveContact}`}
                    className="inline-flex items-center min-h-12 ds-label font-normal text-mourning-deep hover:underline tabular-nums break-all"
                  >
                    {effectiveContact}
                  </a>
                  {sharedContactReq && !canAccessPrivateContact && (
                    <Text variant="caption" tone="primary" className="font-medium">
                      {t.contactPrivacy.sharedByFamily}
                    </Text>
                  )}
                  {(isPublisher || isAdmin) && (
                    <Text variant="caption" className="text-mourning-muted">
                      Privacy: {getContactVisibilityLabel(contactVisibility, lang)}
                    </Text>
                  )}
                </div>
              ) : isPublisher || isAdmin ? (
                <Text variant="caption" className="text-mourning-muted pl-7">
                  {t.contactPrivacy.noNumberSaved} ({getContactVisibilityLabel(contactVisibility, lang)})
                </Text>
              ) : contactVisibility === 'public' && !isSignedIn ? (
                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <Text variant="label" className="text-mourning-muted">
                    {t.contactPrivacy.signInToViewNumber}
                  </Text>
                  {onRequireSignIn && (
                    <Button variant="mourning" onClick={onRequireSignIn}>
                      {t.contactPrivacy.signInButton}
                    </Button>
                  )}
                </div>
              ) : canRequestContact ? (
                <div className="pt-1 flex flex-wrap items-center gap-3">
                  <Text variant="label" className="text-mourning-muted">
                    {t.contactPrivacy.hiddenForPrivacy}
                  </Text>
                  <Button
                    variant="mourning-outline"
                    icon={MessageSquare}
                    onClick={handleOpenSampark}
                  >
                    {t.contactPrivacy.contactButton}
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </Card>
      )}

      {/* 3. MAP CARD: Qabristan Name, Address, Map, Get Directions & Parking */}
      {hasLocationSection && (
        <Card variant="mourning" as="section" noPadding className="overflow-hidden">
          <div className="p-4 space-y-3">
            <InfoRow
              icon={MapPin}
              label={t.inteqal.graveyardName}
              value={graveyardName || cityClean}
              sub={
                graveyardName && (graveyardLocation || cityClean)
                  ? [graveyardLocation, cityClean].filter(Boolean).join(', ')
                  : graveyardLocation || undefined
              }
              tone="mourning"
            />

            <div className="w-full aspect-[16/10] sm:aspect-[16/9] rounded-xl overflow-hidden border border-mourning-border bg-mourning-tint">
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
              className="w-full min-h-12 inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-mourning text-mourning-surface ds-btn-text hover:bg-mourning-deep transition-colors cursor-pointer"
            >
              <Icon icon={Navigation} size="md" />
              <span>{t.actions.getDirections}</span>
            </a>
          </div>

          {showParkingSection && (
            <div className="px-4 py-3 border-t border-mourning-border bg-mourning-tint/70">
              <InfoRow
                icon={Car}
                label="Parking"
                value={parkingStatusLabel || undefined}
                sub={parkingNoteClean || undefined}
                tone="mourning"
              />
            </div>
          )}
        </Card>
      )}

      {/* 4. Announcement & Condolence Notice Card */}
      {condolenceNotice && (
        <Card variant="muted" as="section" className="border-mourning-border space-y-3">
          <SectionHeader
            title={t.inteqal.condolenceNotice}
            icon={FileText}
            tone="mourning"
            className="border-b border-mourning-border pb-3"
          />
          <Text variant="body" className="text-text-primary whitespace-pre-line break-words">
            {condolenceNotice}
          </Text>
        </Card>
      )}

      {/* 5. Namaz-e-Wehshat Request (shown only on published Inteqal detail page) */}
      {item.status === 'published' &&
        item.moderationStatus !== 'pending' &&
        item.moderationStatus !== 'rejected' && (
          <Card variant="mourning-tinted" as="section">
            <Text variant="label" className="text-mourning break-words">
              {t.inteqalForm.namazEWehshatNote}
            </Text>
          </Card>
        )}

      {/* 6. Collapsible Namaz-e-Wehshat Prayer Guide Accordion */}
      <Card variant="mourning" as="section" noPadding className="overflow-hidden">
        <button
          type="button"
          onClick={() => setPrayerGuideOpen((prev) => !prev)}
          aria-expanded={prayerGuideOpen}
          aria-controls={guidePanelId}
          className="w-full p-4 text-left flex items-start sm:items-center justify-between gap-3 hover:bg-mourning-tint transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-mourning min-h-12"
        >
          <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
            <Icon icon={BookOpen} box boxTone="mourning" />
            <div className="min-w-0 flex-1 space-y-0.5">
              <Heading level={3} tone="mourning" className="break-words">
                How to Recite Namaz-e-Wehshat
              </Heading>
              <Text variant="caption" className="text-mourning-muted">
                Prayer guide · Step-by-step instructions
              </Text>
              <div className="pt-1 sm:hidden">
                <Text variant="label" as="span" className="text-mourning font-semibold">
                  {prayerGuideOpen ? 'Hide Prayer Instructions' : 'View Prayer Instructions'}
                </Text>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Text variant="label" as="span" className="hidden sm:inline text-mourning font-semibold whitespace-nowrap">
              {prayerGuideOpen ? 'Hide Prayer Instructions' : 'View Prayer Instructions'}
            </Text>
            <Icon icon={prayerGuideOpen ? ChevronUp : ChevronDown} box boxTone="mourning" />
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
            <div className="px-4 pb-5 pt-2 sm:px-6 sm:pb-6 border-t border-mourning-border space-y-5">
              <div className="space-y-2 pt-2">
                <Heading level={3} tone="mourning">
                  When to Pray
                </Heading>
                <ul className="space-y-2 pl-1">
                  <li>
                    <Text variant="body" as="span" className="text-mourning">
                      <span className="font-semibold">• Timing:</span> The first night after burial,
                      best performed after &apos;Isha prayer.
                    </Text>
                  </li>
                  <li>
                    <Text variant="body" as="span" className="text-mourning">
                      <span className="font-semibold">• Delayed burial:</span> If burial is delayed
                      or the body is moved elsewhere, defer the prayer until the first night after
                      burial takes place.
                    </Text>
                  </li>
                </ul>
              </div>

              <div aria-hidden="true" className="h-px w-full bg-mourning-border" />

              <div className="space-y-3">
                <Heading level={3} tone="mourning">
                  Step-by-Step Method
                </Heading>
                <ol className="space-y-3.5 pl-1">
                  <li>
                    <Text variant="body" as="span" className="text-mourning">
                      <span className="font-semibold">1. Niyyah (Intention):</span> Form the
                      intention to pray two rak&apos;ahs of Namaz-e-Wahshat seeking nearness to
                      Allah and gifting the reward to the deceased.
                    </Text>
                  </li>
                  <li className="space-y-1.5">
                    <Text variant="body" as="div" className="font-semibold text-mourning">
                      2. First Rak&apos;ah:
                    </Text>
                    <ul className="space-y-1.5 pl-4 text-mourning-muted">
                      <li>
                        <Text variant="body" as="span" tone="muted">
                          • Recite Surah Al-Fatihah (Al-Hamd).
                        </Text>
                      </li>
                      <li>
                        <Text variant="body" as="span" tone="muted">
                          • Recite Ayat al-Kursi once (an alternative method uses Surah Al-Ikhlas /
                          Tawhid twice).
                        </Text>
                      </li>
                      <li>
                        <Text variant="body" as="span" tone="muted">
                          • Perform Ruku and Sujud as normal.
                        </Text>
                      </li>
                    </ul>
                  </li>
                  <li className="space-y-1.5">
                    <Text variant="body" as="div" className="font-semibold text-mourning">
                      3. Second Rak&apos;ah:
                    </Text>
                    <ul className="space-y-1.5 pl-4 text-mourning-muted">
                      <li>
                        <Text variant="body" as="span" tone="muted">
                          • Stand up and recite Surah Al-Fatihah (Al-Hamd).
                        </Text>
                      </li>
                      <li>
                        <Text variant="body" as="span" tone="muted">
                          • Recite Surah Al-Qadr 10 times (an alternative method uses Surah
                          Al-Takathur 10 times).
                        </Text>
                      </li>
                      <li>
                        <Text variant="body" as="span" tone="muted">
                          • Perform Ruku, Sujud, Tashahhud, and Salaam (Qunoot may also be performed
                          before Ruku).
                        </Text>
                      </li>
                    </ul>
                  </li>
                </ol>
              </div>

              <div aria-hidden="true" className="h-px w-full bg-mourning-border" />

              <div className="space-y-2.5">
                <Heading level={3} tone="mourning">
                  Post-Prayer Supplication
                </Heading>
                <Text variant="body" className="text-mourning">
                  After Salaam, recite the salawat to gift the reward of the prayer, inserting the
                  deceased person&apos;s name (and their father&apos;s name) where indicated:
                </Text>
                <div className="rounded-2xl bg-bg border border-mourning-border p-4 space-y-2.5">
                  <Text variant="label" className="italic text-mourning break-words">
                    Allahumma salli &apos;ala Muhammadin wa ali Muhammad, wab&apos;ath thawabaha
                    ila qabri dhalikal mayyit [Name of deceased bin Father&apos;s name].
                  </Text>
                  {deceasedName && (
                    <Text
                      variant="label"
                      className="text-mourning border-t border-mourning-border pt-2.5 break-words"
                    >
                      For {deceasedName}: Allahumma salli &apos;ala Muhammadin wa ali Muhammad,
                      wab&apos;ath thawabaha ila qabri dhalikal mayyit{' '}
                      <span className="font-semibold text-mourning-deep">
                        {deceasedName}
                        {fatherName && deceasedInfo.gender
                          ? ` ${deceasedInfo.gender === 'female' ? 'bint' : 'bin'} ${fatherName}`
                          : ''}
                      </span>
                      .
                    </Text>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      <PhotoLightboxModal
        isOpen={photoViewerOpen && showProfilePhoto}
        src={photoSrc}
        alt={deceasedName || t.inteqal.menuTitle}
        closeLabel={t.actions.close}
        onClose={() => setPhotoViewerOpen(false)}
      />
    </div>
  );
}

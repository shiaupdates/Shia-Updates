import { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  Landmark,
  Link2,
  Lock,
  MapPin,
  MessageSquare,
  Navigation,
  RotateCcw,
  Share2,
  User,
  Users,
  Utensils,
} from 'lucide-react';
import type {
  AttendanceStatus,
  CommunityEvent,
  EventCategory,
  HijriMonthStartRecord,
  LanguageCode,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import {
  buildGoogleMapsDirectionsUrl,
  formatDistanceLabel,
  formatReadableDate,
  formatTime12h,
  getEventCategoryLabel,
} from '../utils/formatters';
import {
  extractEventDeceasedInfo,
  isFatehaCategoryEvent,
  resolveEventCardImage,
} from '../utils/deceasedPerson';
import { formatIndianHijriDateLabel } from '../utils/indianShiaHijri';
import {
  buildEventSharePayload,
  shareListingWithPhoto,
} from '../utils/shareListing';
import { isPrivateEvent } from '../utils/privateInvite';
import { getEventSubcategoryLabel } from '../utils/categoryMigration';
import { normalizeContactVisibility } from '../utils/contactPrivacy';
import type { ContactRequestTarget } from './ContactRequestModal';
import { CategoryIcon, LazyCarouselImage, ResilientImage } from './CategoryIcon';
import { InteqalStrip } from './InteqalStrip';
import { PeekCarousel } from './PeekCarousel';
import { VerifiedOrganizerBadge } from './VerifiedOrganizerBadge';

interface EventCardProps {
  event: CommunityEvent;
  category?: EventCategory;
  lang: LanguageCode;
  hijriMonthStarts?: HijriMonthStartRecord[];
  userRsvp?: AttendanceStatus;
  distanceKm?: number | null;
  onSelect: (event: CommunityEvent) => void;
  onSelectInteqalById?: (inteqalId: string) => void;
  onRepost?: (event: CommunityEvent) => void;
  statusLabel?: string;
  compact?: boolean;
  homeFatehaCard?: boolean;
  homeEventCard?: boolean;
  showResponseCount?: boolean;
  canShare?: boolean;
  eagerImage?: boolean;
  carouselTrackRef?: React.RefObject<HTMLElement | null>;
  shouldSuppressClick?: () => boolean;
  currentUid?: string | null;
  onOpenContactRequest?: (target: ContactRequestTarget) => void;
}

function SoberFatehaPortraitPlaceholder() {
  return (
    <div className="w-full h-full bg-slate-100 flex items-center justify-center p-2">
      <User className="w-7 h-7 text-slate-400" />
    </div>
  );
}

export function EventCard({
  event,
  category,
  lang,
  hijriMonthStarts = [],
  userRsvp,
  distanceKm,
  onSelect,
  onSelectInteqalById,
  onRepost,
  statusLabel,
  compact = false,
  homeFatehaCard = false,
  homeEventCard = false,
  showResponseCount = false,
  canShare,
  eagerImage = false,
  carouselTrackRef,
  shouldSuppressClick,
  currentUid,
  onOpenContactRequest,
}: EventCardProps) {
  const t = TRANSLATIONS[lang];
  const distText = formatDistanceLabel(distanceKm ?? null);
  const [fatehaPhotoFailed, setFatehaPhotoFailed] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const imgInfo = resolveEventCardImage(event);
  const cardImageSrc = imgInfo.cardSrc;

  useEffect(() => {
    setFatehaPhotoFailed(false);
  }, [cardImageSrc]);

  useEffect(() => {
    if (!copiedShare) return;
    const timer = window.setTimeout(() => setCopiedShare(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedShare]);

  const showAudienceBadge =
    event.audienceType === 'men' || event.audienceType === 'women';
  const audienceLabel =
    event.audienceType === 'women'
      ? t.audience.women
      : event.audienceType === 'men'
      ? t.audience.men
      : t.audience.both;

  const categoryText = getEventCategoryLabel(category, event, lang);
  const isFateha = isFatehaCategoryEvent(event);
  const subTypeLabel = getEventSubcategoryLabel(event);
  const isPrivate = isPrivateEvent(event);
  const allowShare = isPrivate ? Boolean(canShare) : canShare !== false;
  const organizerUid = event.organizerId || event.createdBy || event.userId || '';
  const isOwner = Boolean(currentUid && organizerUid && currentUid === organizerUid);
  const contactVisibility = normalizeContactVisibility(event);
  const showSamparkButton = Boolean(
    onOpenContactRequest &&
      organizerUid &&
      !isOwner &&
      (contactVisibility === 'hidden' ||
        (isFateha && contactVisibility === 'yes_attendees' && userRsvp !== 'yes'))
  );
  const deceasedInfo = extractEventDeceasedInfo(event, lang);
  const deceasedSubline =
    deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel;

  const handleOpenContactModal = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!onOpenContactRequest || !organizerUid) return;
    onOpenContactRequest({
      targetType: 'event',
      targetId: event.id,
      targetTitle: isFateha ? deceasedInfo.name || event.title : event.title,
      targetCity: event.city,
      organizerUid,
      organizerName: event.organizerName,
      sober: isFateha,
    });
  };

  const rsvpLabel =
    userRsvp === 'yes'
      ? t.myEvents.attendingYes
      : userRsvp === 'maybe'
      ? t.myEvents.attendingMaybe
      : userRsvp === 'no'
      ? t.details.noShort
      : null;

  if (isFateha) {
    const showFatehaPhoto = Boolean(cardImageSrc?.trim() && !fatehaPhotoFailed);
    const primaryLocation = [event.venueName?.trim(), event.city?.trim()]
      .filter(Boolean)
      .join(', ');
    const targetDate = event.expiredDate || event.eventDate;
    const formattedDate = formatReadableDate(targetDate, lang);
    const hijriDateLabel = formatIndianHijriDateLabel(targetDate, hijriMonthStarts, lang);
    const formattedTime = event.startTime ? formatTime12h(event.startTime) : '';
    const subTypeBadge = subTypeLabel || 'Esal E Sawab';
    const sharePayload = buildEventSharePayload(event, lang, hijriMonthStarts);

    const handleActivate = () => {
      if (shouldSuppressClick?.()) return;
      onSelect(event);
    };

    return (
      <article
        onClick={handleActivate}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(event);
          }
        }}
        className={`group relative w-full h-full rounded-2xl border border-slate-300 hover:border-slate-500 ${
          homeFatehaCard ? 'bg-[#FFFDF8]' : 'bg-white'
        } shadow-xs hover:shadow-md transition-all cursor-pointer overflow-hidden flex flex-col justify-between select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2937]`}
      >
        <div className="p-4 flex-1 flex flex-col justify-center space-y-3">
          {/* Left 3:4 Portrait + Right Identity & 3 Compact Lines */}
          <div className="flex flex-row items-start gap-3">
            <div className="w-[104px] sm:w-[116px] shrink-0 self-start">
              <div className="relative w-full aspect-[3/4] rounded-xl border border-slate-200 bg-slate-100 overflow-hidden">
                {showFatehaPhoto ? (
                  carouselTrackRef ? (
                    <LazyCarouselImage
                      src={cardImageSrc}
                      alt={deceasedInfo.name || event.title}
                      eager={eagerImage}
                      scrollRootRef={carouselTrackRef}
                      placeholderClassName="bg-slate-100"
                      onError={() => setFatehaPhotoFailed(true)}
                      className="w-full h-full object-cover object-top block"
                    />
                  ) : (
                    <ResilientImage
                      src={cardImageSrc}
                      alt={deceasedInfo.name || event.title}
                      fallbackTitle={deceasedInfo.name || event.title}
                      soberFallback
                      loading="lazy"
                      className="w-full h-full object-cover object-top block"
                    />
                  )
                ) : (
                  <SoberFatehaPortraitPlaceholder />
                )}
                {event.status === 'cancelled' && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                    <span className="text-[11px] font-semibold text-white tracking-wide">
                      {t.statusLabels.cancelled}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap pb-0.5">
                <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-300 text-[11px] font-semibold text-[#1F2937] whitespace-nowrap">
                  {subTypeBadge}
                </span>
                {isPrivate && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-50 border border-amber-300 text-[11px] font-semibold text-amber-900 whitespace-nowrap">
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>Khaas Dawat</span>
                  </span>
                )}
                {statusLabel && (
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-semibold whitespace-nowrap border ${
                      event.moderationStatus === 'rejected'
                        ? 'bg-red-50 text-red-800 border-red-200'
                        : event.status !== 'draft' && event.moderationStatus === 'pending'
                        ? 'bg-amber-50 text-amber-900 border-amber-200'
                        : (event.moderationStatus === 'approved' || event.moderationStatus === 'private_live') && event.status === 'published'
                        ? 'bg-emerald-50 text-[#075B45] border-emerald-200'
                        : 'bg-slate-100 text-slate-700 border-slate-300'
                    }`}
                  >
                    {statusLabel}
                  </span>
                )}
              </div>

              <h3 className="text-[15px] sm:text-base font-bold text-[#111827] leading-snug break-words group-hover:text-black transition-colors flex items-center gap-1.5 flex-wrap">
                <span>{deceasedInfo.name || event.title}</span>
                {event.isVerifiedOrganizer && (
                  <VerifiedOrganizerBadge size="xs" className="shrink-0" />
                )}
              </h3>

              {deceasedSubline && (
                <p className="text-xs font-medium text-slate-700 leading-snug break-words">
                  {deceasedSubline}
                </p>
              )}

              <div className="pt-1.5 mt-1 border-t border-slate-200/80 space-y-1 text-xs text-slate-700">
                <div className="flex items-start gap-1.5 min-w-0 leading-snug">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                  <div className="min-w-0 tabular-nums break-words">
                    <span className="font-semibold text-[#263238]">{formattedDate}</span>
                    {hijriDateLabel && (
                      <span className="text-[11px] text-slate-500 font-normal">
                        {' '}· {hijriDateLabel}
                      </span>
                    )}
                  </div>
                </div>

                {formattedTime && (
                  <div className="flex items-start gap-1.5 min-w-0 leading-snug">
                    <Clock className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                    <span className="min-w-0 tabular-nums break-words font-medium text-[#263238]">
                      {formattedTime}
                    </span>
                  </div>
                )}

                {primaryLocation && (
                  <a
                    href={buildGoogleMapsDirectionsUrl(event)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                    aria-label={`Directions to ${primaryLocation}`}
                    className="flex items-start justify-between gap-1.5 min-w-0 rounded-lg -mx-1 px-1 py-0.5 hover:bg-slate-100/80 transition-colors group/loc"
                  >
                    <div className="flex items-start gap-1.5 min-w-0 flex-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                      <span className="min-w-0 flex-1 font-medium text-[#263238] leading-snug line-clamp-2 break-words group-hover/loc:underline">
                        {primaryLocation}
                        {distText ? (
                          <span className="text-slate-500 font-normal tabular-nums">
                            {' '}· {distText}
                          </span>
                        ) : null}
                      </span>
                    </div>
                    <Navigation className="w-3.5 h-3.5 text-slate-500 group-hover/loc:text-[#111827] mt-0.5 shrink-0" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {statusLabel && event.moderationStatus === 'rejected' && event.rejectionReason && (
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              <span className="font-semibold">Reason: </span>
              <span>{event.rejectionReason}</span>
            </div>
          )}

          {(showSamparkButton || onRepost || (event.linkedInteqalId && onSelectInteqalById)) && (
            <div
              className="pt-2 border-t border-slate-200/75 flex flex-wrap items-center justify-between gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-wrap items-center gap-2">
                {showSamparkButton && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={handleOpenContactModal}
                    className="min-h-[34px] px-3 py-1 rounded-xl border border-slate-300 bg-white text-xs font-semibold text-[#1F2937] hover:bg-[#1F2937] hover:text-white hover:border-[#1F2937] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                    <span>Sampark karein</span>
                  </button>
                )}
                {event.linkedInteqalId && onSelectInteqalById && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectInteqalById(event.linkedInteqalId!);
                    }}
                    className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#1F2937] cursor-pointer transition-colors max-w-full"
                  >
                    <Link2 className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate max-w-[180px]">
                      {event.linkedInteqalTitle || 'View Linked Inteqal'}
                    </span>
                  </button>
                )}
              </div>
              {onRepost && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRepost(event);
                  }}
                  className="min-h-[34px] px-3 py-1 rounded-xl border border-[#075B45]/35 bg-[#075B45]/8 text-xs font-semibold text-[#075B45] hover:bg-[#075B45] hover:text-white hover:border-[#075B45] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Dobara post karein</span>
                </button>
              )}
            </div>
          )}
        </div>

        <InteqalStrip payload={sharePayload} lang={lang} showShare={allowShare} />
      </article>
    );
  }

  if (homeEventCard) {
    const dateText = `${formatReadableDate(event.eventDate, lang)}${
      event.endDate && event.endDate !== event.eventDate
        ? ` – ${formatReadableDate(event.endDate, lang)}`
        : ''
    }`;
    const timeText =
      event.startTime && event.endTime
        ? `${formatTime12h(event.startTime)} – ${formatTime12h(event.endTime)}`
        : event.startTime
        ? formatTime12h(event.startTime)
        : '';
    const sharePayload = buildEventSharePayload(event, lang, hijriMonthStarts);

    const handleHomeEventActivate = () => {
      if (shouldSuppressClick?.()) return;
      onSelect(event);
    };

    return (
      <article
        onClick={handleHomeEventActivate}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(event);
          }
        }}
        className="group w-full h-full bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/35 shadow-[0_2px_10px_-4px_rgba(7,91,69,0.08)] overflow-hidden hover:border-[#075B45]/45 hover:shadow-[0_6px_18px_-6px_rgba(7,91,69,0.14)] transition-all cursor-pointer flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45]"
      >
        {/* 1. Image (16:9 thumbnail) */}
        {!compact && (
          <div className="relative aspect-[16/9] shrink-0 bg-[#F4EFE2] overflow-hidden">
            {carouselTrackRef ? (
              <LazyCarouselImage
                src={cardImageSrc}
                alt={event.title}
                eager={eagerImage}
                scrollRootRef={carouselTrackRef}
                placeholderClassName="bg-[#F4EFE2]"
                fallback={
                  <div className="w-full h-full bg-gradient-to-br from-[#075B45] via-[#054635] to-[#043D2E] islamic-lattice-bg flex flex-col items-center justify-center p-4 text-center">
                    <Landmark className="w-7 h-7 text-[#BD984B] mb-1.5" />
                    <span className="text-xs font-medium text-[#FAF7F0]/95 line-clamp-2 max-w-[200px]">
                      {event.title}
                    </span>
                  </div>
                }
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            ) : (
              <ResilientImage
                src={cardImageSrc}
                alt={event.title}
                fallbackTitle={event.title}
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
            )}
            {allowShare && (
              <button
                type="button"
                data-compact-icon="true"
                aria-label={copiedShare ? t.actions.linkCopied : t.actions.share}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  void shareListingWithPhoto({
                    payload: sharePayload,
                    onCopied: () => setCopiedShare(true),
                  });
                }}
                className="absolute top-2.5 right-2.5 z-10 min-h-[30px] px-2.5 py-1 rounded-full bg-[#FFFDF8]/95 hover:bg-white border border-[#BD984B]/55 text-[#075B45] shadow-sm text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {copiedShare ? (
                  <Check className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Share2 className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{copiedShare ? t.actions.linkCopied : t.actions.share}</span>
              </button>
            )}
            {event.status === 'cancelled' && (
              <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                <span className="text-sm font-semibold text-white tracking-wide">
                  {t.statusLabels.cancelled}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
          <div className="space-y-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                {isPrivate ? (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#075B45]/10 border border-[#075B45]/30 text-[11px] font-semibold text-[#075B45]">
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>Khaas Dawat</span>
                  </span>
                ) : (
                  <span />
                )}
                {compact && allowShare && (
                  <button
                    type="button"
                    data-compact-icon="true"
                    aria-label={copiedShare ? t.actions.linkCopied : t.actions.share}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      void shareListingWithPhoto({
                        payload: sharePayload,
                        onCopied: () => setCopiedShare(true),
                      });
                    }}
                    className="min-h-[30px] px-2.5 py-1 rounded-full bg-[#FAF7F0] hover:bg-[#F3EDE0] border border-[#BD984B]/45 text-[#075B45] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    {copiedShare ? (
                      <Check className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Share2 className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{copiedShare ? t.actions.linkCopied : t.actions.share}</span>
                  </button>
                )}
              </div>
              <h3 className="text-base sm:text-lg font-semibold text-[#263238] leading-snug line-clamp-2 group-hover:text-[#075B45] transition-colors">
                {event.title}
              </h3>
              {(deceasedInfo.name || deceasedSubline) && (
                <div className="flex items-center gap-2.5 rounded-xl border border-[#BD984B]/35 bg-[#FAF7F0] px-2.5 py-2 min-w-0">
                  {deceasedInfo.photoUrl && (
                    <div className="w-9 h-11 rounded-lg border border-[#BD984B]/60 bg-[#F4ECD7] overflow-hidden shrink-0">
                      <img
                        src={deceasedInfo.photoUrl}
                        alt={deceasedInfo.name || event.title}
                        loading="lazy"
                        className="w-full h-full object-cover object-top block"
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    {deceasedInfo.name && (
                      <div className="text-xs sm:text-sm font-semibold text-[#075B45] leading-snug truncate">
                        {deceasedInfo.name}
                      </div>
                    )}
                    {deceasedSubline && (
                      <div className="text-[0.6875rem] sm:text-xs font-medium text-[#4E5B61] leading-snug truncate">
                        {deceasedSubline}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 text-xs sm:text-sm min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[#263238] font-medium min-w-0">
                <Calendar className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                <span className="tabular-nums break-words">{dateText}</span>
              </div>
              {timeText && (
                <div className="inline-flex items-center gap-1.5 text-[#4E5B61] min-w-0 shrink-0">
                  <Clock className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                  <span className="tabular-nums whitespace-nowrap">{timeText}</span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 text-xs font-medium min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[#075B45] min-w-0">
                <CategoryIcon
                  iconName={category?.iconName || 'calendar'}
                  className="w-3.5 h-3.5 text-[#BD984B] shrink-0"
                />
                <span className="break-words">
                  {categoryText}
                  {subTypeLabel ? ` · ${subTypeLabel}` : ''}
                </span>
              </div>
              {showAudienceBadge && (
                <div className="inline-flex items-center gap-1 text-[#4E5B61] shrink-0 whitespace-nowrap">
                  <Users className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                  <span>{audienceLabel}</span>
                </div>
              )}
            </div>
          </div>

          <div className="space-y-2.5 mt-auto">
            {(event.organizerName || event.isVerifiedOrganizer || showSamparkButton) && (
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0 text-xs text-[#263238]">
                <div className="flex items-center gap-1.5 min-w-0">
                  {event.organizerName && (
                    <span className="truncate font-medium">{event.organizerName}</span>
                  )}
                  {event.isVerifiedOrganizer && (
                    <VerifiedOrganizerBadge size="xs" showLabel={!event.organizerName} />
                  )}
                </div>
                {showSamparkButton && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={handleOpenContactModal}
                    className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#075B45]/35 bg-[#075B45]/8 text-xs font-semibold text-[#075B45] hover:bg-[#075B45] hover:text-white transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                    <span>Sampark karein</span>
                  </button>
                )}
              </div>
            )}

            {(event.venueName || event.city || distText) && (
              <a
                href={buildGoogleMapsDirectionsUrl(event)}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
                aria-label={`Directions to ${[event.venueName, event.city].filter(Boolean).join(', ')}`}
                className="pt-2.5 border-t border-[#BD984B]/20 flex items-center justify-between gap-2 min-w-0 text-xs sm:text-sm text-[#4E5B61] hover:text-[#075B45] transition-colors group/loc"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <MapPin className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                  <span className="truncate group-hover/loc:underline">
                    {[event.venueName, event.city].filter(Boolean).join(', ')}
                  </span>
                  {distText && (
                    <>
                      {(event.venueName || event.city) && (
                        <span aria-hidden="true" className="text-[#BD984B] shrink-0">·</span>
                      )}
                      <span className="text-xs font-medium text-[#075B45] whitespace-nowrap shrink-0 tabular-nums">
                        {distText}
                      </span>
                    </>
                  )}
                </div>
                <Navigation className="w-3.5 h-3.5 text-[#075B45] shrink-0" />
              </a>
            )}
          </div>
        </div>
      </article>
    );
  }

  const defaultSharePayload = buildEventSharePayload(event, lang, hijriMonthStarts);

  return (
    <article
        onClick={() => onSelect(event)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onSelect(event);
          }
        }}
        className="group w-full h-full bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/35 shadow-[0_2px_10px_-4px_rgba(7,91,69,0.08)] overflow-hidden hover:border-[#075B45]/45 hover:shadow-[0_6px_18px_-6px_rgba(7,91,69,0.14)] transition-all cursor-pointer flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45]"
      >
        <div>
          {!compact && (
            <div className="relative aspect-[16/9] bg-[#F4EFE2] overflow-hidden">
              <ResilientImage
                src={cardImageSrc}
                alt={event.title}
                fallbackTitle={event.title}
                loading="lazy"
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              {allowShare && (
                <button
                  type="button"
                  data-compact-icon="true"
                  aria-label={copiedShare ? t.actions.linkCopied : t.actions.share}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    void shareListingWithPhoto({
                      payload: defaultSharePayload,
                      onCopied: () => setCopiedShare(true),
                    });
                  }}
                  className="absolute top-2.5 right-2.5 z-10 min-h-[30px] px-2.5 py-1 rounded-full bg-[#FFFDF8]/95 hover:bg-white border border-[#BD984B]/55 text-[#075B45] shadow-sm text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  {copiedShare ? (
                    <Check className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <Share2 className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span>{copiedShare ? t.actions.linkCopied : t.actions.share}</span>
                </button>
              )}
              {event.status === 'cancelled' && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                  <span className="text-sm font-semibold text-white tracking-wide">
                    {t.statusLabels.cancelled}
                  </span>
                </div>
              )}
            </div>
          )}

          <div className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs text-[#4E5B61]">
              <div className="flex items-center gap-1.5 font-medium text-[#075B45] min-w-0">
                <CategoryIcon iconName={category?.iconName || 'calendar'} className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                <span className="truncate">
                  {categoryText}
                  {subTypeLabel ? ` · ${subTypeLabel}` : ''}
                </span>
                {showAudienceBadge && (
                  <>
                    <span aria-hidden="true" className="text-[#BD984B]">·</span>
                    <span className="text-[#4E5B61] truncate">{audienceLabel}</span>
                  </>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {userRsvp && (
                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      userRsvp === 'yes'
                        ? 'text-[#075B45]'
                        : userRsvp === 'maybe'
                        ? 'text-[#755718]'
                        : 'text-[#4E5B61]'
                    }`}
                  >
                    {rsvpLabel}
                  </span>
                )}
                {compact && allowShare && (
                  <button
                    type="button"
                    data-compact-icon="true"
                    aria-label={copiedShare ? t.actions.linkCopied : t.actions.share}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      void shareListingWithPhoto({
                        payload: defaultSharePayload,
                        onCopied: () => setCopiedShare(true),
                      });
                    }}
                    className="min-h-[30px] px-2.5 py-1 rounded-full bg-[#FAF7F0] hover:bg-[#F3EDE0] border border-[#BD984B]/45 text-[#075B45] text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    {copiedShare ? (
                      <Check className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <Share2 className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span>{copiedShare ? t.actions.linkCopied : t.actions.share}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              {isPrivate && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#075B45]/10 border border-[#075B45]/30 text-[11px] font-semibold text-[#075B45]">
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>Khaas Dawat</span>
                </span>
              )}
              <h3 className="text-base sm:text-lg font-semibold text-[#263238] leading-snug line-clamp-2 group-hover:text-[#075B45] transition-colors">
                {event.title}
              </h3>
              {(deceasedInfo.name || deceasedSubline) && (
                <div className="flex items-center gap-2.5 rounded-xl border border-[#BD984B]/35 bg-[#FAF7F0] px-2.5 py-2 min-w-0">
                  {deceasedInfo.photoUrl && (
                    <div className="w-9 h-11 rounded-lg border border-[#BD984B]/60 bg-[#F4ECD7] overflow-hidden shrink-0">
                      <img
                        src={deceasedInfo.photoUrl}
                        alt={deceasedInfo.name || event.title}
                        loading="lazy"
                        className="w-full h-full object-cover object-top block"
                      />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    {deceasedInfo.name && (
                      <div className="text-xs sm:text-sm font-semibold text-[#075B45] leading-snug truncate">
                        {deceasedInfo.name}
                      </div>
                    )}
                    {deceasedSubline && (
                      <div className="text-[0.6875rem] sm:text-xs font-medium text-[#4E5B61] leading-snug truncate">
                        {deceasedSubline}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5 text-xs sm:text-sm text-[#4E5B61]">
              <div className="flex items-center gap-2">
                <Calendar className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                <span className="tabular-nums truncate text-[#263238]">
                  {`${formatReadableDate(event.eventDate, lang)}${
                    event.endDate && event.endDate !== event.eventDate
                      ? ` – ${formatReadableDate(event.endDate, lang)}`
                      : ''
                  }`}
                </span>
              </div>
              {event.startTime && (
                <div className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                  <span className="tabular-nums">
                    {event.endTime
                      ? `${formatTime12h(event.startTime)} – ${formatTime12h(event.endTime)}`
                      : formatTime12h(event.startTime)}
                  </span>
                </div>
              )}
              {event.preacherName && (
                <div className="flex items-center gap-2">
                  <User className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                  <span className="truncate">{event.preacherName}</span>
                </div>
              )}
              {(event.venueName || event.city || distText) && (
                <a
                  href={buildGoogleMapsDirectionsUrl(event)}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={(e) => e.stopPropagation()}
                  onPointerDown={(e) => e.stopPropagation()}
                  aria-label={`Directions to ${[event.venueName, event.city].filter(Boolean).join(', ')}`}
                  className="flex items-center justify-between gap-2 min-w-0 rounded-lg -mx-1.5 px-1.5 py-1 hover:bg-[#F4EFE2]/70 transition-colors group/loc"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                    <span className="truncate group-hover/loc:underline">
                      {[event.venueName, event.city].filter(Boolean).join(', ')}
                    </span>
                    {distText && (
                      <>
                        {(event.venueName || event.city) && (
                          <span aria-hidden="true" className="text-[#BD984B] shrink-0">·</span>
                        )}
                        <span className="text-xs font-medium text-[#075B45] whitespace-nowrap shrink-0 tabular-nums">
                          {distText}
                        </span>
                      </>
                    )}
                  </div>
                  <Navigation className="w-3.5 h-3.5 text-[#075B45] shrink-0" />
                </a>
              )}
            </div>
          </div>
        </div>

        {showResponseCount && (!isPrivate || allowShare) && (
          <div className="mx-4 sm:mx-5 mb-3 px-3 py-2.5 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 space-y-2 tabular-nums">
            <div className="flex items-center justify-between text-[0.6875rem] font-semibold text-[#075B45]">
              <span>{t.organizer.attendanceReports}</span>
              <span className="text-[#4E5B61]">
                {t.details.totalResponses}:{' '}
                <strong className="text-[#263238]">{event.totalResponses}</strong>
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center pt-1.5 border-t border-[#BD984B]/20">
              <div>
                <div className="text-[0.625rem] font-medium text-[#4E5B61] truncate">
                  {t.myEvents.attendingYes}
                </div>
                <div className="text-sm font-bold text-[#075B45]">{event.yesCount}</div>
              </div>
              <div>
                <div className="text-[0.625rem] font-medium text-[#4E5B61] truncate">
                  {t.details.maybeShort}
                </div>
                <div className="text-sm font-bold text-[#755718]">{event.maybeCount}</div>
              </div>
              <div>
                <div className="text-[0.625rem] font-medium text-[#4E5B61] truncate">
                  {t.details.noShort}
                </div>
                <div className="text-sm font-bold text-[#4E5B61]">{event.noCount}</div>
              </div>
            </div>
          </div>
        )}

        {statusLabel && event.moderationStatus === 'rejected' && event.rejectionReason && (
          <div className="px-4 sm:px-5 pb-3">
            <div className="p-2.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-800">
              <span className="font-semibold">Reason: </span>
              <span>{event.rejectionReason}</span>
            </div>
          </div>
        )}

        {(event.organizerName ||
          event.isVerifiedOrganizer ||
          statusLabel ||
          event.repeatWeekly ||
          event.foodAvailable ||
          showSamparkButton ||
          onRepost) && (
          <div className="px-4 sm:px-5 py-3 border-t border-[#BD984B]/25 bg-[#FAF7F0]/55 flex flex-wrap items-center justify-between gap-2.5 text-xs text-[#4E5B61]">
            <div className="min-w-0 flex flex-wrap items-center gap-1.5">
              {event.organizerName && (
                <span className="truncate font-medium text-[#263238]">{event.organizerName}</span>
              )}
              {event.isVerifiedOrganizer && (
                <VerifiedOrganizerBadge size="xs" showLabel={!event.organizerName} />
              )}
              {statusLabel && (
                <>
                  {(event.organizerName || event.isVerifiedOrganizer) && (
                    <span aria-hidden="true" className="text-[#BD984B] shrink-0">·</span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded-md text-[0.6875rem] font-semibold shrink-0 whitespace-nowrap border ${
                      event.moderationStatus === 'rejected'
                        ? 'bg-red-50 text-red-700 border-red-200'
                        : event.status !== 'draft' && event.moderationStatus === 'pending'
                        ? 'bg-amber-50 text-amber-800 border-amber-300'
                        : (event.moderationStatus === 'approved' || event.moderationStatus === 'private_live') && event.status === 'published'
                        ? 'bg-emerald-50 text-[#075B45] border-[#075B45]/25'
                        : 'bg-[#FAF7F0] text-[#755718] border-[#BD984B]/35'
                    }`}
                  >
                    {statusLabel}
                  </span>
                </>
              )}
              {event.repeatWeekly && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[0.6875rem] font-semibold bg-[#075B45]/10 text-[#075B45] border border-[#075B45]/20 shrink-0 whitespace-nowrap">
                  <RotateCcw className="w-2.5 h-2.5" />
                  <span>Weekly</span>
                </span>
              )}
            </div>
            {(event.foodAvailable || showSamparkButton || onRepost) && (
              <div
                className="flex flex-wrap items-center gap-1.5 shrink-0 tabular-nums"
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
              >
                {event.foodAvailable && (
                  <span
                    className="inline-flex items-center gap-1 text-[#075B45]"
                    title={`${t.details.foodAndNiyaz}: ${
                      (event.foodDetails || '').toLowerCase().includes('take away') ||
                      (event.foodDetails || '').toLowerCase().includes('packet') ||
                      (event.foodDetails || '').toLowerCase().includes('box')
                        ? t.details.niyazTakeAway
                        : t.details.niyazDineIn
                    }`}
                  >
                    <Utensils className="w-3.5 h-3.5" />
                  </span>
                )}
                {showSamparkButton && (
                  <button
                    type="button"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={handleOpenContactModal}
                    className="min-h-[34px] px-3 py-1 rounded-xl border border-[#075B45]/35 bg-[#075B45]/10 text-xs font-semibold text-[#075B45] hover:bg-[#075B45] hover:text-[#FAF7F0] hover:border-[#075B45] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                    <span>Sampark karein</span>
                  </button>
                )}
                {onRepost && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onRepost(event);
                    }}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#075B45]/35 bg-[#075B45]/10 text-xs font-semibold text-[#075B45] hover:bg-[#075B45] hover:text-[#FAF7F0] hover:border-[#075B45] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Dobara post karein</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </article>
  );
}

/**
 * Homepage-Exclusive Horizontal Swipeable Sober Fateha Carousel.
 */
export function HomeFatehaCarousel({
  events,
  categoryMap,
  lang,
  hijriMonthStarts = [],
  getDistanceKm,
  onSelect,
  onSelectInteqalById,
  title,
  viewAllLabel,
  onViewAll,
  currentUid,
  onOpenContactRequest,
}: {
  events: CommunityEvent[];
  categoryMap: Record<string, EventCategory>;
  lang: LanguageCode;
  hijriMonthStarts?: HijriMonthStartRecord[];
  getDistanceKm: (ev: CommunityEvent) => number | null;
  onSelect: (event: CommunityEvent) => void;
  onSelectInteqalById?: (inteqalId: string) => void;
  title?: string;
  viewAllLabel?: string;
  onViewAll?: () => void;
  currentUid?: string | null;
  onOpenContactRequest?: (target: ContactRequestTarget) => void;
}) {
  return (
    <PeekCarousel
      items={events}
      title={title}
      ariaLabel="Esal E Sawab carousel"
      previousLabel="Previous Esal E Sawab card"
      nextLabel="Next Esal E Sawab card"
      cardWidth="86%"
      gap={12}
      sober
      singleFullWidth
      showViewAll={Boolean(onViewAll)}
      viewAllLabel={viewAllLabel}
      onViewAll={onViewAll}
      renderItem={(ev, _idx, { trackRef, eagerImage, shouldSuppressClick }) => (
        <EventCard
          event={ev}
          category={categoryMap[ev.categoryId]}
          lang={lang}
          hijriMonthStarts={hijriMonthStarts}
          distanceKm={getDistanceKm(ev)}
          onSelect={onSelect}
          onSelectInteqalById={onSelectInteqalById}
          homeFatehaCard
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

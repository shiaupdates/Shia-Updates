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
import { Button, EventMetaRow, Heading, Icon, Text } from './ui';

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
    <div className="w-full h-full bg-mourning-tint flex items-center justify-center p-2 text-mourning-muted">
      <Icon icon={User} size="lg" />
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
        className={`group relative w-full rounded-2xl border border-mourning-border hover:border-mourning ${
          homeFatehaCard ? 'bg-surface' : 'bg-surface'
        } shadow-xs hover:shadow-md transition-all cursor-pointer overflow-hidden flex flex-col select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-mourning`}
      >
        <div className="ds-card-pad flex flex-col gap-2">
          {/* Left 38% 3:4 Portrait + Right Identity & 3 Compact Lines */}
          <div className="flex flex-row items-start gap-3">
            <div className="w-[38%] shrink-0 self-start">
              <div className="relative w-full aspect-[3/4] rounded-xl border border-mourning-border bg-slate-200 overflow-hidden">
                {showFatehaPhoto ? (
                  carouselTrackRef ? (
                    <LazyCarouselImage
                      src={cardImageSrc}
                      alt={deceasedInfo.name || event.title}
                      eager={eagerImage}
                      scrollRootRef={carouselTrackRef}
                      placeholderClassName="bg-slate-200"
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
                    <Text variant="caption" as="span" className="font-semibold text-white tracking-wide">
                      {t.statusLabels.cancelled}
                    </Text>
                  </div>
                )}
              </div>
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap pb-0.5">
                <span className="px-2 py-0.5 rounded-md bg-mourning-tint border border-mourning-border ds-caption font-semibold text-mourning whitespace-nowrap">
                  {subTypeBadge}
                </span>
                {isPrivate && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-subtle border border-border-strong ds-caption font-semibold text-accent-ink whitespace-nowrap">
                    <Icon icon={Lock} size="sm" />
                    <span>{t.privateInvite.badge}</span>
                  </span>
                )}
                {statusLabel && (
                  <span
                    className={`px-2 py-0.5 rounded-md ds-caption font-semibold whitespace-nowrap border ${
                      event.moderationStatus === 'rejected'
                        ? 'bg-danger-soft text-danger border-danger/30'
                        : event.status !== 'draft' && event.moderationStatus === 'pending'
                        ? 'bg-surface-subtle text-accent-ink border-border-strong'
                        : (event.moderationStatus === 'approved' || event.moderationStatus === 'private_live') && event.status === 'published'
                        ? 'bg-primary/10 text-primary border-primary/25'
                        : 'bg-mourning-tint text-mourning border-mourning-border'
                    }`}
                  >
                    {statusLabel}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 min-w-0">
                <Heading level={3} tone="mourning" className="truncate min-w-0 group-hover:text-mourning-deep transition-colors">
                  {deceasedInfo.name || event.title}
                </Heading>
                {event.isVerifiedOrganizer && (
                  <VerifiedOrganizerBadge size="xs" className="shrink-0" />
                )}
              </div>

              {deceasedSubline && (
                <Text variant="label" className="font-normal text-mourning-muted truncate">
                  {deceasedSubline}
                </Text>
              )}

              <div className="pt-1.5 mt-1 border-t border-mourning-border space-y-1.5">
                <EventMetaRow
                  icon={Calendar}
                  text={formattedDate}
                  sub={hijriDateLabel || undefined}
                  singleLine
                  tabular
                  tone="mourning"
                  iconTone="mourning"
                />

                {formattedTime && (
                  <EventMetaRow
                    icon={Clock}
                    text={formattedTime}
                    singleLine
                    tabular
                    tone="mourning"
                  />
                )}

                {primaryLocation && (
                  <EventMetaRow
                    icon={MapPin}
                    text={primaryLocation}
                    inlineSuffix={
                      distText ? (
                        <Text variant="caption" as="span" className="text-mourning-muted tabular-nums whitespace-nowrap">
                          · {distText}
                        </Text>
                      ) : undefined
                    }
                    singleLine
                    tone="mourning"
                    directionsHref={buildGoogleMapsDirectionsUrl(event)}
                    directionsAriaLabel={`Directions to ${primaryLocation}`}
                  />
                )}
              </div>
            </div>
          </div>

          {statusLabel && event.moderationStatus === 'rejected' && event.rejectionReason && (
            <div className="p-3 rounded-xl bg-danger-soft border border-danger/25 ds-caption text-danger">
              <span className="font-semibold">Reason: </span>
              <span>{event.rejectionReason}</span>
            </div>
          )}

          {(showSamparkButton || onRepost || (event.linkedInteqalId && onSelectInteqalById)) && (
            <div
              className="pt-2 border-t border-mourning-border flex flex-wrap items-center justify-between gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-wrap items-center gap-2">
                {showSamparkButton && (
                  <Button
                    type="button"
                    variant="mourning-outline"
                    icon={MessageSquare}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={handleOpenContactModal}
                    className="px-3 whitespace-nowrap"
                  >
                    {t.contactPrivacy.contactButton}
                  </Button>
                )}
                {event.linkedInteqalId && onSelectInteqalById && (
                  <Button
                    type="button"
                    variant="mourning-outline"
                    icon={Link2}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectInteqalById(event.linkedInteqalId!);
                    }}
                    className="px-3 max-w-full"
                  >
                    <span className="truncate max-w-[180px]">
                      {event.linkedInteqalTitle || 'View Linked Inteqal'}
                    </span>
                  </Button>
                )}
              </div>
              {onRepost && (
                <Button
                  type="button"
                  variant="secondary"
                  icon={RotateCcw}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRepost(event);
                  }}
                  className="px-3 whitespace-nowrap"
                >
                  {t.activity.repostButton}
                </Button>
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
        className="group w-full bg-surface rounded-2xl border border-border shadow-xs overflow-hidden hover:border-primary/45 hover:shadow-md transition-all cursor-pointer flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        {/* 1. Image (16:9 thumbnail) */}
        {!compact && (
          <div className="relative aspect-[16/9] shrink-0 bg-surface-subtle overflow-hidden">
            {carouselTrackRef ? (
              <LazyCarouselImage
                src={cardImageSrc}
                alt={event.title}
                eager={eagerImage}
                scrollRootRef={carouselTrackRef}
                placeholderClassName="bg-surface-subtle"
                fallback={
                  <div className="w-full h-full bg-gradient-to-br from-primary via-primary-hover to-primary-deep islamic-lattice-bg flex flex-col items-center justify-center p-4 text-center">
                    <Icon icon={Landmark} size="lg" className="text-accent mb-1.5" />
                    <Text variant="caption" as="span" className="font-semibold text-bg line-clamp-2 max-w-[200px]">
                      {event.title}
                    </Text>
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
                className="absolute top-2.5 right-2.5 z-10 min-h-10 px-3 py-1 rounded-full bg-surface/95 hover:bg-surface border border-border-strong text-primary shadow-xs ds-caption font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <Icon icon={copiedShare ? Check : Share2} size="sm" />
                <span>{copiedShare ? t.actions.linkCopied : t.actions.share}</span>
              </button>
            )}
            {event.status === 'cancelled' && (
              <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                <Text variant="label" as="span" className="font-semibold text-white tracking-wide">
                  {t.statusLabels.cancelled}
                </Text>
              </div>
            )}
          </div>
        )}

        <div className="ds-card-pad flex flex-col gap-2">
          <div className="flex flex-col gap-2">
            <div className="flex flex-col gap-1.5">
              {(isPrivate || (compact && allowShare)) && (
                <div className="flex items-center justify-between gap-2">
                  {isPrivate ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 border border-primary/25 ds-caption font-semibold text-primary">
                      <Icon icon={Lock} size="sm" />
                      <span>{t.privateInvite.badge}</span>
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
                      className="min-h-10 px-3 py-1 rounded-full bg-bg hover:bg-surface-subtle border border-border-strong text-primary ds-caption font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                    >
                      <Icon icon={copiedShare ? Check : Share2} size="sm" />
                      <span>{copiedShare ? t.actions.linkCopied : t.actions.share}</span>
                    </button>
                  )}
                </div>
              )}
              <Heading level={3} className="line-clamp-2 group-hover:text-primary transition-colors">
                {event.title}
              </Heading>
              {(deceasedInfo.name || deceasedSubline) && (
                <div className="flex items-center gap-2.5 rounded-xl border border-border bg-bg px-2.5 py-2 min-w-0">
                  {deceasedInfo.photoUrl && (
                    <div className="w-9 h-11 rounded-lg border border-border-strong bg-surface-subtle overflow-hidden shrink-0">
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
                      <Text variant="label" className="font-semibold text-primary truncate">
                        {deceasedInfo.name}
                      </Text>
                    )}
                    {deceasedSubline && (
                      <Text variant="caption" className="text-text-secondary truncate">
                        {deceasedSubline}
                      </Text>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 min-w-0">
              <EventMetaRow
                icon={Calendar}
                text={dateText}
                tabular
                iconTone="primary"
              />
              {timeText && (
                <EventMetaRow
                  icon={Clock}
                  text={timeText}
                  singleLine
                  tabular
                />
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5 min-w-0">
              <div className="inline-flex items-center gap-2 text-primary min-w-0">
                <CategoryIcon
                  iconName={category?.iconName || 'calendar'}
                  className="ds-icon-sm shrink-0"
                />
                <Text variant="caption" as="span" className="font-semibold text-primary break-words">
                  {categoryText}
                  {subTypeLabel ? ` · ${subTypeLabel}` : ''}
                </Text>
              </div>
              {showAudienceBadge && (
                <div className="inline-flex items-center gap-1.5 text-text-secondary shrink-0 whitespace-nowrap">
                  <Icon icon={Users} size="sm" />
                  <Text variant="caption" as="span">{audienceLabel}</Text>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {(event.organizerName || event.isVerifiedOrganizer || showSamparkButton) && (
              <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  {event.organizerName && (
                    <Text variant="caption" as="span" className="truncate font-semibold text-text-primary">
                      {event.organizerName}
                    </Text>
                  )}
                  {event.isVerifiedOrganizer && (
                    <VerifiedOrganizerBadge size="xs" showLabel={!event.organizerName} />
                  )}
                </div>
                {showSamparkButton && (
                  <Button
                    type="button"
                    variant="secondary"
                    icon={MessageSquare}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={handleOpenContactModal}
                    className="px-3 whitespace-nowrap shrink-0"
                  >
                    {t.contactPrivacy.contactButton}
                  </Button>
                )}
              </div>
            )}

            {(event.venueName || event.city || distText) && (
              <div className="pt-2 border-t border-border">
                <EventMetaRow
                  icon={MapPin}
                  text={[event.venueName, event.city].filter(Boolean).join(', ')}
                  inlineSuffix={
                    distText ? (
                      <Text variant="caption" as="span" className="font-semibold text-primary whitespace-nowrap tabular-nums">
                        {(event.venueName || event.city) ? `· ${distText}` : distText}
                      </Text>
                    ) : undefined
                  }
                  singleLine
                  directionsHref={buildGoogleMapsDirectionsUrl(event)}
                  directionsAriaLabel={`Directions to ${[event.venueName, event.city].filter(Boolean).join(', ')}`}
                />
              </div>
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
        className="group w-full bg-surface rounded-2xl border border-border shadow-xs overflow-hidden hover:border-primary/45 hover:shadow-md transition-all cursor-pointer flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <div>
          {!compact && (
            <div className="relative aspect-[16/9] bg-surface-subtle overflow-hidden">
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
                  className="absolute top-2.5 right-2.5 z-10 min-h-10 px-3 py-1 rounded-full bg-surface/95 hover:bg-surface border border-border-strong text-primary shadow-xs ds-caption font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  <Icon icon={copiedShare ? Check : Share2} size="sm" />
                  <span>{copiedShare ? t.actions.linkCopied : t.actions.share}</span>
                </button>
              )}
              {event.status === 'cancelled' && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                  <Text variant="label" as="span" className="font-semibold text-white tracking-wide">
                    {t.statusLabels.cancelled}
                  </Text>
                </div>
              )}
            </div>
          )}

          <div className="ds-card-pad flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 text-text-secondary">
              <div className="flex items-center gap-1.5 font-semibold text-primary min-w-0">
                <CategoryIcon iconName={category?.iconName || 'calendar'} className="ds-icon-sm shrink-0" />
                <Text variant="caption" as="span" className="font-semibold text-primary truncate">
                  {categoryText}
                  {subTypeLabel ? ` · ${subTypeLabel}` : ''}
                </Text>
                {showAudienceBadge && (
                  <>
                    <span aria-hidden="true" className="text-text-secondary">·</span>
                    <Text variant="caption" as="span" className="truncate">{audienceLabel}</Text>
                  </>
                )}
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {userRsvp && (
                  <Text
                    variant="caption"
                    as="span"
                    className={`font-semibold shrink-0 ${
                      userRsvp === 'yes'
                        ? 'text-primary'
                        : userRsvp === 'maybe'
                        ? 'text-accent-ink'
                        : 'text-text-secondary'
                    }`}
                  >
                    {rsvpLabel}
                  </Text>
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
                    className="min-h-10 px-3 py-1 rounded-full bg-bg hover:bg-surface-subtle border border-border-strong text-primary ds-caption font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                  >
                    <Icon icon={copiedShare ? Check : Share2} size="sm" />
                    <span>{copiedShare ? t.actions.linkCopied : t.actions.share}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-2">
              {isPrivate && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-primary/10 border border-primary/25 ds-caption font-semibold text-primary">
                  <Icon icon={Lock} size="sm" />
                  <span>{t.privateInvite.badge}</span>
                </span>
              )}
              <Heading level={3} className="line-clamp-2 group-hover:text-primary transition-colors">
                {event.title}
              </Heading>
              {(deceasedInfo.name || deceasedSubline) && (
                <div className="flex items-center gap-2.5 rounded-xl border border-border bg-bg px-2.5 py-2 min-w-0">
                  {deceasedInfo.photoUrl && (
                    <div className="w-9 h-11 rounded-lg border border-border-strong bg-surface-subtle overflow-hidden shrink-0">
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
                      <Text variant="label" className="font-semibold text-primary truncate">
                        {deceasedInfo.name}
                      </Text>
                    )}
                    {deceasedSubline && (
                      <Text variant="caption" className="text-text-secondary truncate">
                        {deceasedSubline}
                      </Text>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <EventMetaRow
                icon={Calendar}
                text={`${formatReadableDate(event.eventDate, lang)}${
                  event.endDate && event.endDate !== event.eventDate
                    ? ` – ${formatReadableDate(event.endDate, lang)}`
                    : ''
                }`}
                singleLine
                tabular
                iconTone="primary"
              />
              {event.startTime && (
                <EventMetaRow
                  icon={Clock}
                  text={
                    event.endTime
                      ? `${formatTime12h(event.startTime)} – ${formatTime12h(event.endTime)}`
                      : formatTime12h(event.startTime)
                  }
                  singleLine
                  tabular
                />
              )}
              {event.preacherName && (
                <EventMetaRow
                  icon={User}
                  text={event.preacherName}
                  singleLine
                />
              )}
              {(event.venueName || event.city || distText) && (
                <EventMetaRow
                  icon={MapPin}
                  text={[event.venueName, event.city].filter(Boolean).join(', ')}
                  inlineSuffix={
                    distText ? (
                      <Text variant="caption" as="span" className="font-semibold text-primary whitespace-nowrap tabular-nums">
                        {(event.venueName || event.city) ? `· ${distText}` : distText}
                      </Text>
                    ) : undefined
                  }
                  singleLine
                  directionsHref={buildGoogleMapsDirectionsUrl(event)}
                  directionsAriaLabel={`Directions to ${[event.venueName, event.city].filter(Boolean).join(', ')}`}
                />
              )}
            </div>
          </div>
        </div>

        {showResponseCount && (!isPrivate || allowShare) && (
          <div className="mx-3 mb-2.5 px-3 py-2 rounded-xl bg-bg border border-border space-y-2 tabular-nums">
            <div className="flex items-center justify-between ds-caption font-semibold text-primary">
              <span>{t.organizer.attendanceReports}</span>
              <span className="text-text-secondary">
                {t.details.totalResponses}:{' '}
                <strong className="text-text-primary">{event.totalResponses}</strong>
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center pt-1.5 border-t border-border">
              <div>
                <Text variant="caption" className="truncate">{t.myEvents.attendingYes}</Text>
                <Text variant="value" className="text-primary">{event.yesCount}</Text>
              </div>
              <div>
                <Text variant="caption" className="truncate">{t.details.maybeShort}</Text>
                <Text variant="value" className="text-accent-ink">{event.maybeCount}</Text>
              </div>
              <div>
                <Text variant="caption" className="truncate">{t.details.noShort}</Text>
                <Text variant="value" className="text-text-secondary">{event.noCount}</Text>
              </div>
            </div>
          </div>
        )}

        {statusLabel && event.moderationStatus === 'rejected' && event.rejectionReason && (
          <div className="px-3 pb-2.5">
            <div className="p-3 rounded-xl bg-danger-soft border border-danger/25 ds-caption text-danger">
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
          <div className="px-3 py-2 border-t border-border bg-bg/60 flex flex-wrap items-center justify-between gap-2 text-text-secondary">
            <div className="min-w-0 flex flex-wrap items-center gap-1.5">
              {event.organizerName && (
                <Text variant="caption" as="span" className="truncate font-semibold text-text-primary">
                  {event.organizerName}
                </Text>
              )}
              {event.isVerifiedOrganizer && (
                <VerifiedOrganizerBadge size="xs" showLabel={!event.organizerName} />
              )}
              {statusLabel && (
                <>
                  {(event.organizerName || event.isVerifiedOrganizer) && (
                    <span aria-hidden="true" className="text-text-secondary shrink-0">·</span>
                  )}
                  <span
                    className={`px-2 py-0.5 rounded-md ds-caption font-semibold shrink-0 whitespace-nowrap border ${
                      event.moderationStatus === 'rejected'
                        ? 'bg-danger-soft text-danger border-danger/25'
                        : event.status !== 'draft' && event.moderationStatus === 'pending'
                        ? 'bg-surface-subtle text-accent-ink border-border-strong'
                        : (event.moderationStatus === 'approved' || event.moderationStatus === 'private_live') && event.status === 'published'
                        ? 'bg-primary/10 text-primary border-primary/25'
                        : 'bg-bg text-accent-ink border-border'
                    }`}
                  >
                    {statusLabel}
                  </span>
                </>
              )}
              {event.repeatWeekly && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md ds-caption font-semibold bg-primary/10 text-primary border border-primary/20 shrink-0 whitespace-nowrap">
                  <Icon icon={RotateCcw} size="sm" />
                  <span>Weekly</span>
                </span>
              )}
            </div>
            {(event.foodAvailable || showSamparkButton || onRepost) && (
              <div
                className="flex flex-wrap items-center gap-2 shrink-0 tabular-nums"
                onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => e.stopPropagation()}
              >
                {event.foodAvailable && (
                  <span
                    className="inline-flex items-center gap-1 text-primary"
                    title={`${t.details.foodAndNiyaz}: ${
                      (event.foodDetails || '').toLowerCase().includes('take away') ||
                      (event.foodDetails || '').toLowerCase().includes('packet') ||
                      (event.foodDetails || '').toLowerCase().includes('box')
                        ? t.details.niyazTakeAway
                        : t.details.niyazDineIn
                    }`}
                  >
                    <Icon icon={Utensils} size="sm" />
                  </span>
                )}
                {showSamparkButton && (
                  <Button
                    type="button"
                    variant="secondary"
                    icon={MessageSquare}
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={handleOpenContactModal}
                    className="px-3 whitespace-nowrap"
                  >
                    {t.contactPrivacy.contactButton}
                  </Button>
                )}
                {onRepost && (
                  <Button
                    type="button"
                    variant="secondary"
                    icon={RotateCcw}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRepost(event);
                    }}
                    className="px-3 whitespace-nowrap"
                  >
                    {t.activity.repostButton}
                  </Button>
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

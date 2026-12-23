import { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  Link2,
  MapPin,
  MessageSquare,
  Share2,
  User,
  Users,
} from 'lucide-react';
import type {
  CommunityEvent,
  EventCategory,
  HijriMonthStartRecord,
  InteqalAnnouncement,
  LanguageCode,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import {
  buildGoogleMapsDirectionsUrl,
  formatReadableDate,
  formatTime12h,
  getEventCategoryLabel,
} from '../utils/formatters';
import {
  extractEventDeceasedInfo,
  extractInteqalDeceasedInfo,
  resolveEventCardImage,
  resolveInteqalCardImage,
} from '../utils/deceasedPerson';
import { formatIndianHijriDateLabel } from '../utils/indianShiaHijri';
import {
  extractAreaLabel,
  formatConciseLocation,
  isDeceasedApplicableForDisplay,
  isFatehaEvent,
} from '../utils/eventSearch';
import { getEventSubcategoryLabel } from '../utils/categoryMigration';
import {
  buildEventSharePayload,
  buildInteqalSharePayload,
  shareListingWithPhoto,
} from '../utils/shareListing';
import { normalizeContactVisibility } from '../utils/contactPrivacy';
import { CategoryIcon, ResilientImage } from './CategoryIcon';
import type { ContactRequestTarget } from './ContactRequestModal';
import { InteqalStrip } from './InteqalStrip';
import { VerifiedOrganizerBadge } from './VerifiedOrganizerBadge';
import { Button, EventMetaRow, Heading, Icon, Text } from './ui';

interface EventSearchResultCardProps {
  kind: 'event';
  event: CommunityEvent;
  category?: EventCategory;
  lang: LanguageCode;
  hijriMonthStarts?: HijriMonthStartRecord[];
  currentUid?: string | null;
  onOpenContactRequest?: (target: ContactRequestTarget) => void;
  onSelect: (ev: CommunityEvent) => void;
  onSelectInteqalById?: (inteqalId: string) => void;
}

interface InteqalSearchResultCardProps {
  kind: 'inteqal';
  item: InteqalAnnouncement;
  category?: EventCategory;
  lang: LanguageCode;
  hijriMonthStarts?: HijriMonthStartRecord[];
  currentUid?: string | null;
  onOpenContactRequest?: (target: ContactRequestTarget) => void;
  onSelect: (item: InteqalAnnouncement) => void;
}

export type SearchResultCardProps =
  | EventSearchResultCardProps
  | InteqalSearchResultCardProps;

function buildShortVenueLocation(
  venueName?: string,
  address?: string,
  city?: string
): string {
  const cleanVenue = (venueName || '').trim();
  const cleanCity = (city || '').trim();
  if (cleanVenue && cleanCity) {
    if (cleanVenue.toLowerCase().includes(cleanCity.toLowerCase())) {
      return cleanVenue;
    }
    return `${cleanVenue}, ${cleanCity}`;
  }
  if (cleanVenue) return cleanVenue;
  const area = extractAreaLabel(venueName, address, city);
  return formatConciseLocation(area, address, city);
}

function buildInteqalMapsUrl(item: InteqalAnnouncement): string {
  const parts = [
    item.graveyardName,
    item.graveyardLocation,
    item.janazaPlace,
    item.city,
  ]
    .map((v) => (v || '').trim())
    .filter(Boolean);
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(parts.join(', '))}`;
}

export function SearchResultCard(props: SearchResultCardProps) {
  const t = TRANSLATIONS[props.lang];
  const [copiedShare, setCopiedShare] = useState(false);

  useEffect(() => {
    if (!copiedShare) return;
    const timer = window.setTimeout(() => setCopiedShare(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copiedShare]);

  if (props.kind === 'inteqal') {
    const {
      item,
      lang,
      hijriMonthStarts = [],
      currentUid,
      onOpenContactRequest,
      onSelect,
    } = props;
    const deceasedInfo = extractInteqalDeceasedInfo(item, lang);
    const deceasedSubline =
      deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel;
    const rawAge = (item.age || '').trim();
    const ageText = rawAge
      ? /^\d+$/.test(rawAge)
        ? lang === 'hi'
          ? `${rawAge} वर्ष`
          : lang === 'ur'
          ? `${rawAge} سال`
          : lang === 'hinglish'
          ? `${rawAge} Saal`
          : `${rawAge} Years`
        : rawAge
      : '';
    const targetDateStr = item.inteqalDate || item.burialDate || '';
    const dateLabel = targetDateStr ? formatReadableDate(targetDateStr, lang) : '';
    const hijriDateLabel = targetDateStr
      ? formatIndianHijriDateLabel(targetDateStr, hijriMonthStarts, lang)
      : '';
    const timeLabel = item.burialTime ? formatTime12h(item.burialTime) : '';
    const sublineWithAge = [deceasedSubline, ageText].filter(Boolean).join(' · ');
    const locationLabel = buildShortVenueLocation(
      item.graveyardName,
      item.graveyardLocation,
      item.city
    );
    const img = resolveInteqalCardImage(item);
    const sharePayload = buildInteqalSharePayload(item, lang, hijriMonthStarts);
    const displayLocation = locationLabel || (item.janazaPlace || '').trim();
    const organizerUid = item.submittedByUid || '';
    const isOwner = Boolean(currentUid && organizerUid && currentUid === organizerUid);
    const contactVisibility = normalizeContactVisibility(item);
    const showSamparkBtn = Boolean(
      onOpenContactRequest && organizerUid && !isOwner && contactVisibility !== 'public'
    );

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
        className="group bg-surface rounded-2xl border border-mourning-border hover:border-mourning hover:shadow-md transition-all duration-200 cursor-pointer overflow-hidden flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-mourning"
      >
        <div className="ds-card-pad flex flex-col gap-2">
          <div className="flex items-start gap-3">
            {/* Left: 38% 3:4 Portrait Thumbnail */}
            <div className="w-[38%] aspect-[3/4] rounded-xl border border-mourning-border bg-slate-200 overflow-hidden shrink-0 self-start">
              {img.cardSrc ? (
                <ResilientImage
                  src={img.cardSrc}
                  alt={deceasedInfo.name || item.deceasedName}
                  soberFallback
                  loading="lazy"
                  className="w-full h-full object-cover object-top block"
                />
              ) : (
                <div className="w-full h-full bg-mourning-tint flex items-center justify-center text-mourning-muted">
                  <Icon icon={User} size="lg" />
                </div>
              )}
            </div>

            {/* Right: Single-line Name, S/o + Age, Thin Divider, 3 Compact Rows */}
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 min-w-0">
                <Heading level={3} tone="mourning" className="truncate min-w-0 group-hover:text-mourning-deep transition-colors">
                  {deceasedInfo.name || item.deceasedName}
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

              {(dateLabel || timeLabel || displayLocation) && (
                <div className="pt-1.5 mt-1 border-t border-mourning-border space-y-1.5">
                  {dateLabel && (
                    <EventMetaRow
                      icon={Calendar}
                      text={dateLabel}
                      sub={hijriDateLabel || undefined}
                      singleLine
                      tabular
                      tone="mourning"
                      iconTone="mourning"
                    />
                  )}

                  {timeLabel && (
                    <EventMetaRow
                      icon={Clock}
                      text={timeLabel}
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
                      directionsHref={buildInteqalMapsUrl(item)}
                      directionsAriaLabel={`Directions to ${displayLocation}`}
                    />
                  )}
                </div>
              )}
            </div>
          </div>

          {showSamparkBtn && (
            <div className="pt-2 border-t border-mourning-border flex justify-start">
              <Button
                type="button"
                variant="mourning-outline"
                icon={MessageSquare}
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenContactRequest?.({
                    targetType: 'inteqal',
                    targetId: item.id,
                    targetTitle: `Inteqal: ${deceasedInfo.name || item.deceasedName}`,
                    targetCity: item.city,
                    organizerUid,
                    organizerName: item.applicantName,
                    sober: true,
                  });
                }}
                className="px-3 whitespace-nowrap"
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

  const {
    event,
    category,
    lang,
    hijriMonthStarts = [],
    currentUid,
    onOpenContactRequest,
    onSelect,
    onSelectInteqalById,
  } = props;
  const isFateha = isFatehaEvent(event);
  const organizerUid = event.organizerId || event.createdBy || event.userId || '';
  const isOwner = Boolean(currentUid && organizerUid && currentUid === organizerUid);
  const contactVisibility = normalizeContactVisibility(event);
  const showEventSamparkBtn = Boolean(
    onOpenContactRequest &&
      organizerUid &&
      !isOwner &&
      (contactVisibility === 'hidden' || (isFateha && contactVisibility === 'yes_attendees'))
  );
  const subTypeLabel = getEventSubcategoryLabel(event);
  const categoryText = getEventCategoryLabel(category, event, lang);
  const categoryLine =
    !isFateha && subTypeLabel ? `${categoryText} · ${subTypeLabel}` : categoryText;

  const deceasedInfo = extractEventDeceasedInfo(event, lang);
  const showDeceasedLine = isFateha || isDeceasedApplicableForDisplay(event, category);
  const deceasedSubline =
    deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel;

  const locationText = isFateha
    ? buildShortVenueLocation(event.venueName, event.address, event.city)
    : formatConciseLocation(event.venueName, event.address, event.city);

  const img = resolveEventCardImage(event);
  const thumbSrc = img.cardSrc;

  if (isFateha) {
    const targetDate = event.expiredDate || event.eventDate;
    const fatehaDateLabel = formatReadableDate(targetDate, lang);
    const hijriDateLabel = formatIndianHijriDateLabel(targetDate, hijriMonthStarts, lang);
    const fatehaTimeLabel = event.startTime ? formatTime12h(event.startTime) : '';
    const subTypeBadge = subTypeLabel || 'Esal E Sawab';
    const sharePayload = buildEventSharePayload(event, lang, hijriMonthStarts);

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
        className="group bg-surface rounded-2xl border border-mourning-border hover:border-mourning hover:shadow-md transition-all duration-200 cursor-pointer overflow-hidden flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-mourning"
      >
        <div className="ds-card-pad flex flex-col gap-2">
          <div className="flex items-start gap-3">
            {/* Left: 38% 3:4 Portrait Thumbnail */}
            <div className="w-[38%] aspect-[3/4] rounded-xl border border-mourning-border bg-slate-200 overflow-hidden shrink-0 self-start">
              {thumbSrc ? (
                <ResilientImage
                  src={thumbSrc}
                  alt={deceasedInfo.name || event.title}
                  soberFallback
                  loading="lazy"
                  className="w-full h-full object-cover object-top block"
                />
              ) : (
                <div className="w-full h-full bg-mourning-tint flex items-center justify-center text-mourning-muted">
                  <Icon icon={User} size="lg" />
                </div>
              )}
            </div>

            {/* Right: Badge, Single-line Name, S/o, Thin Divider, 3 Compact Rows */}
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap pb-0.5">
                <span className="px-2 py-0.5 rounded-md bg-mourning-tint border border-mourning-border ds-caption font-semibold text-mourning whitespace-nowrap">
                  {subTypeBadge}
                </span>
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
                  text={fatehaDateLabel}
                  sub={hijriDateLabel || undefined}
                  singleLine
                  tabular
                  tone="mourning"
                  iconTone="mourning"
                />

                {fatehaTimeLabel && (
                  <EventMetaRow
                    icon={Clock}
                    text={fatehaTimeLabel}
                    singleLine
                    tabular
                    tone="mourning"
                  />
                )}

                {locationText && (
                  <EventMetaRow
                    icon={MapPin}
                    text={locationText}
                    singleLine
                    tone="mourning"
                    directionsHref={buildGoogleMapsDirectionsUrl(event)}
                    directionsAriaLabel={`Directions to ${locationText}`}
                  />
                )}
              </div>
            </div>
          </div>

          {((event.linkedInteqalId && onSelectInteqalById) || showEventSamparkBtn) && (
            <div className="pt-2 border-t border-mourning-border flex flex-wrap items-center gap-2">
              {showEventSamparkBtn && (
                <Button
                  type="button"
                  variant="mourning-outline"
                  icon={MessageSquare}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenContactRequest?.({
                      targetType: 'event',
                      targetId: event.id,
                      targetTitle: deceasedInfo.name || event.title,
                      targetCity: event.city,
                      organizerUid,
                      organizerName: event.organizerName,
                      sober: true,
                    });
                  }}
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
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectInteqalById(event.linkedInteqalId!);
                  }}
                  className="px-3"
                >
                  <span className="truncate max-w-[180px]">
                    {event.linkedInteqalTitle || 'View Inteqal'}
                  </span>
                </Button>
              )}
            </div>
          )}
        </div>

        <InteqalStrip payload={sharePayload} lang={lang} />
      </article>
    );
  }

  const showAudienceBadge =
    event.audienceType === 'men' || event.audienceType === 'women';
  const audienceLabel =
    event.audienceType === 'women'
      ? t.audience.women
      : event.audienceType === 'men'
      ? t.audience.men
      : t.audience.both;

  const deceasedDetailText = (() => {
    if (!showDeceasedLine) return null;
    const nameDiffers =
      Boolean(deceasedInfo.name) &&
      deceasedInfo.name!.trim().toLowerCase() !== event.title.trim().toLowerCase();
    if (nameDiffers) {
      return [deceasedInfo.name, deceasedSubline].filter(Boolean).join(' · ');
    }
    return deceasedSubline;
  })();

  const dateText = `${formatReadableDate(event.eventDate, lang)}${
    event.endDate && event.endDate !== event.eventDate
      ? ` – ${formatReadableDate(event.endDate, lang)}`
      : ''
  }`;
  const timeText = event.startTime
    ? event.endTime
      ? `${formatTime12h(event.startTime)} – ${formatTime12h(event.endTime)}`
      : formatTime12h(event.startTime)
    : '';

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
      className="group bg-surface rounded-2xl border border-border hover:border-primary/55 hover:shadow-md transition-all duration-200 cursor-pointer ds-card-pad flex items-start gap-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
    >
      {/* Left: Square Event Thumbnail */}
      <div className="w-20 h-20 sm:w-24 sm:h-24 aspect-square rounded-xl border border-border bg-surface-subtle overflow-hidden shrink-0">
        {thumbSrc ? (
          <ResilientImage
            src={thumbSrc}
            alt={event.title}
            loading="lazy"
            className="w-full h-full object-cover block transition-transform duration-200 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-primary via-primary-hover to-primary-deep islamic-lattice-bg flex items-center justify-center text-accent">
            <CategoryIcon
              iconName={category?.iconName || 'calendar'}
              className="ds-icon-lg"
            />
          </div>
        )}
      </div>

      {/* Right: Event Information Hierarchy */}
      <div className="flex-1 min-w-0 space-y-1.5">
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 flex-1 pt-0.5">
            <Text variant="caption" as="span" className="font-semibold uppercase tracking-wider text-accent-ink truncate">
              {categoryLine}
            </Text>
            {event.isVerifiedOrganizer && <VerifiedOrganizerBadge size="xs" />}
          </div>
          <button
            type="button"
            data-compact-icon="true"
            aria-label={copiedShare ? t.actions.linkCopied : t.actions.share}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              const payload = buildEventSharePayload(event, lang, hijriMonthStarts);
              void shareListingWithPhoto({
                payload,
                onCopied: () => setCopiedShare(true),
              });
            }}
            className="min-h-10 px-3 py-1 rounded-full border border-border-strong bg-bg hover:bg-surface-subtle ds-caption font-semibold text-primary inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Icon icon={copiedShare ? Check : Share2} size="sm" />
            <span>{copiedShare ? t.actions.linkCopied : t.actions.share}</span>
          </button>
        </div>

        <Heading level={3} className="break-words line-clamp-2 group-hover:text-primary transition-colors">
          {event.title}
        </Heading>

        {deceasedDetailText && (
          <Text variant="caption" className="font-semibold text-primary truncate">
            {deceasedDetailText}
          </Text>
        )}

        {showAudienceBadge && (
          <div className="text-text-secondary flex items-center gap-2">
            <Icon icon={Users} size="sm" />
            <Text variant="caption" as="span" className="truncate">{audienceLabel}</Text>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <EventMetaRow
            icon={Calendar}
            text={dateText}
            singleLine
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

        {locationText && (
          <EventMetaRow
            icon={MapPin}
            text={locationText}
            singleLine
            directionsHref={buildGoogleMapsDirectionsUrl(event)}
            directionsAriaLabel={`Directions to ${locationText}`}
          />
        )}
        {showEventSamparkBtn && (
          <div className="pt-1">
            <Button
              type="button"
              variant="secondary"
              icon={MessageSquare}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation();
                onOpenContactRequest?.({
                  targetType: 'event',
                  targetId: event.id,
                  targetTitle: event.title,
                  targetCity: event.city,
                  organizerUid,
                  organizerName: event.organizerName,
                  sober: false,
                });
              }}
              className="px-3 whitespace-nowrap"
            >
              {t.contactPrivacy.contactButton}
            </Button>
          </div>
        )}
      </div>
    </article>
  );
}

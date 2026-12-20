import { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  Link2,
  MapPin,
  MessageSquare,
  Navigation,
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
    const dateLabel = item.inteqalDate
      ? formatReadableDate(item.inteqalDate, lang)
      : item.burialDate
      ? formatReadableDate(item.burialDate, lang)
      : '';
    const timeLabel = item.burialTime ? formatTime12h(item.burialTime) : '';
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
        className="group bg-white rounded-2xl border border-slate-300 hover:border-slate-500 hover:shadow-md transition-all duration-200 cursor-pointer overflow-hidden flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2937]"
      >
        <div className="p-4 flex-1 flex flex-col justify-center space-y-2.5">
          <div className="flex items-start gap-3.5">
            {/* Left: 3:4 Portrait Thumbnail */}
            <div className="w-[100px] sm:w-[112px] aspect-[3/4] rounded-xl border border-slate-200 bg-slate-100 overflow-hidden shrink-0 self-start">
              {img.cardSrc ? (
                <ResilientImage
                  src={img.cardSrc}
                  alt={deceasedInfo.name || item.deceasedName}
                  soberFallback
                  loading="lazy"
                  className="w-full h-full object-cover object-top block"
                />
              ) : (
                <div className="w-full h-full bg-slate-100 flex items-center justify-center">
                  <User className="w-6 h-6 text-slate-400" />
                </div>
              )}
            </div>

            {/* Right: Name, Father/Mother, Age, Thin Divider, 3 Compact Lines */}
            <div className="flex-1 min-w-0 space-y-1">
              <h3 className="text-[15px] sm:text-base font-bold text-[#111827] leading-snug break-words group-hover:text-black transition-colors flex items-center gap-1.5 flex-wrap">
                <span>{deceasedInfo.name || item.deceasedName}</span>
                {item.isVerifiedOrganizer && (
                  <VerifiedOrganizerBadge size="xs" className="shrink-0" />
                )}
              </h3>

              {deceasedSubline && (
                <div className="text-xs font-medium text-slate-700 leading-snug break-words">
                  {deceasedSubline}
                </div>
              )}

              {ageText && (
                <div className="text-xs text-slate-500 tabular-nums leading-snug">
                  {ageText}
                </div>
              )}

              {(dateLabel || timeLabel || displayLocation) && (
                <div className="pt-1.5 mt-1 border-t border-slate-200/80 space-y-1 text-xs text-slate-700">
                  {dateLabel && (
                    <div className="flex items-start gap-1.5 min-w-0 leading-snug">
                      <Calendar className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                      <div className="min-w-0 tabular-nums break-words">
                        <span className="font-semibold text-[#263238]">{dateLabel}</span>
                      </div>
                    </div>
                  )}

                  {timeLabel && (
                    <div className="flex items-start gap-1.5 min-w-0 leading-snug">
                      <Clock className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                      <span className="min-w-0 tabular-nums break-words font-medium text-[#263238]">
                        {timeLabel}
                      </span>
                    </div>
                  )}

                  {displayLocation && (
                    <a
                      href={buildInteqalMapsUrl(item)}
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
            <div className="pt-2 border-t border-slate-100 flex justify-start">
              <button
                type="button"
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
                className="min-h-[34px] px-3 py-1 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold text-[#1F2937] hover:bg-[#1F2937] hover:text-white transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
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
        className="group bg-white rounded-2xl border border-slate-300 hover:border-slate-500 hover:shadow-md transition-all duration-200 cursor-pointer overflow-hidden flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1F2937]"
      >
        <div className="p-4 flex-1 flex flex-col justify-center space-y-2.5">
          <div className="flex items-start gap-3.5">
            {/* Left: 3:4 Portrait Thumbnail */}
            <div className="w-[100px] sm:w-[112px] aspect-[3/4] rounded-xl border border-slate-200 bg-slate-100 overflow-hidden shrink-0 self-start">
              {thumbSrc ? (
                <ResilientImage
                  src={thumbSrc}
                  alt={deceasedInfo.name || event.title}
                  soberFallback
                  loading="lazy"
                  className="w-full h-full object-cover object-top block"
                />
              ) : (
                <div className="w-full h-full bg-slate-100 flex items-center justify-center">
                  <User className="w-6 h-6 text-slate-400" />
                </div>
              )}
            </div>

            {/* Right: Badge, Name, Father/Mother, Thin Divider, 3 Compact Lines */}
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center gap-1.5 flex-wrap pb-0.5">
                <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-300 text-[11px] font-semibold text-[#1F2937] whitespace-nowrap">
                  {subTypeBadge}
                </span>
              </div>

              <h3 className="text-[15px] sm:text-base font-bold text-[#111827] leading-snug break-words group-hover:text-black transition-colors flex items-center gap-1.5 flex-wrap">
                <span>{deceasedInfo.name || event.title}</span>
                {event.isVerifiedOrganizer && (
                  <VerifiedOrganizerBadge size="xs" className="shrink-0" />
                )}
              </h3>

              {deceasedSubline && (
                <div className="text-xs font-medium text-slate-700 leading-snug break-words">
                  {deceasedSubline}
                </div>
              )}

              <div className="pt-1.5 mt-1 border-t border-slate-200/80 space-y-1 text-xs text-slate-700">
                <div className="flex items-start gap-1.5 min-w-0 leading-snug">
                  <Calendar className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                  <div className="min-w-0 tabular-nums break-words">
                    <span className="font-semibold text-[#263238]">{fatehaDateLabel}</span>
                    {hijriDateLabel && (
                      <span className="text-[11px] text-slate-500 font-normal">
                        {' '}· {hijriDateLabel}
                      </span>
                    )}
                  </div>
                </div>

                {fatehaTimeLabel && (
                  <div className="flex items-start gap-1.5 min-w-0 leading-snug">
                    <Clock className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                    <span className="min-w-0 tabular-nums break-words font-medium text-[#263238]">
                      {fatehaTimeLabel}
                    </span>
                  </div>
                )}

                {locationText && (
                  <a
                    href={buildGoogleMapsDirectionsUrl(event)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    onPointerDown={(e) => e.stopPropagation()}
                    aria-label={`Directions to ${locationText}`}
                    className="flex items-start justify-between gap-1.5 min-w-0 rounded-lg -mx-1 px-1 py-0.5 hover:bg-slate-100/80 transition-colors group/loc"
                  >
                    <div className="flex items-start gap-1.5 min-w-0 flex-1">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
                      <span className="min-w-0 flex-1 font-medium text-[#263238] leading-snug line-clamp-2 break-words group-hover/loc:underline">
                        {locationText}
                      </span>
                    </div>
                    <Navigation className="w-3.5 h-3.5 text-slate-500 group-hover/loc:text-[#111827] mt-0.5 shrink-0" />
                  </a>
                )}
              </div>
            </div>
          </div>

          {((event.linkedInteqalId && onSelectInteqalById) || showEventSamparkBtn) && (
            <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
              {showEventSamparkBtn && (
                <button
                  type="button"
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
                  className="min-h-[34px] px-3 py-1 rounded-xl border border-slate-300 bg-slate-50 text-xs font-semibold text-[#1F2937] hover:bg-[#1F2937] hover:text-white transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <MessageSquare className="w-3.5 h-3.5 shrink-0" />
                  <span>Sampark karein</span>
                </button>
              )}
              {event.linkedInteqalId && onSelectInteqalById && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelectInteqalById(event.linkedInteqalId!);
                  }}
                  className="inline-flex items-center gap-1.5 min-h-[34px] px-2.5 py-1 rounded-xl border border-slate-300 bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#1F2937] cursor-pointer transition-colors"
                >
                  <Link2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate max-w-[180px]">
                    {event.linkedInteqalTitle || 'View Inteqal'}
                  </span>
                </button>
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
      className="group bg-[#FFFDF9] rounded-2xl border border-[#B89B52]/30 hover:border-[#075B46]/55 hover:shadow-md transition-all duration-200 cursor-pointer p-3.5 sm:p-4 flex items-start gap-3.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B46]"
    >
      {/* Left: Square Event Thumbnail */}
      <div className="w-20 h-20 sm:w-24 sm:h-24 aspect-square rounded-xl border border-[#B89B52]/30 bg-[#F8F5EB] overflow-hidden shrink-0">
        {thumbSrc ? (
          <ResilientImage
            src={thumbSrc}
            alt={event.title}
            loading="lazy"
            className="w-full h-full object-cover block transition-transform duration-200 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-[#075B46] via-[#064A39] to-[#043629] islamic-lattice-bg flex items-center justify-center">
            <CategoryIcon
              iconName={category?.iconName || 'calendar'}
              className="w-7 h-7 text-[#B89B52]"
            />
          </div>
        )}
      </div>

      {/* Right: Event Information Hierarchy */}
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-start justify-between gap-2 min-w-0">
          <div className="flex items-center gap-1.5 min-w-0 flex-1 pt-0.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8D702A] truncate">
              {categoryLine}
            </div>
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
            className="min-h-[28px] px-2.5 py-0.5 rounded-full border border-[#B89B52]/45 bg-[#F8F5EB] hover:bg-[#EFE7D5] text-xs font-semibold text-[#075B46] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            {copiedShare ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0 text-[#075B46]" />
                <span>{t.actions.linkCopied}</span>
              </>
            ) : (
              <>
                <Share2 className="w-3.5 h-3.5 shrink-0" />
                <span>{t.actions.share}</span>
              </>
            )}
          </button>
        </div>

        <h3 className="text-sm sm:text-[15px] font-bold text-[#252B29] leading-snug break-words line-clamp-2 group-hover:text-[#075B46] transition-colors">
          {event.title}
        </h3>

        {deceasedDetailText && (
          <div className="text-xs font-medium text-[#075B46] truncate">
            {deceasedDetailText}
          </div>
        )}

        {showAudienceBadge && (
          <div className="text-xs text-[#777A73] flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#B89B52] shrink-0" />
            <span className="truncate">{audienceLabel}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#252B29] tabular-nums">
          <span className="inline-flex items-center gap-1.5 min-w-0">
            <Calendar className="w-3.5 h-3.5 text-[#B89B52] shrink-0" />
            <span className="truncate">{dateText}</span>
          </span>
          {timeText && (
            <span className="inline-flex items-center gap-1.5 shrink-0 text-[#777A73]">
              <Clock className="w-3.5 h-3.5 text-[#B89B52] shrink-0" />
              <span>{timeText}</span>
            </span>
          )}
        </div>

        {locationText && (
          <a
            href={buildGoogleMapsDirectionsUrl(event)}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            aria-label={`Directions to ${locationText}`}
            className="flex items-center justify-between gap-2 text-xs text-[#777A73] hover:text-[#075B46] min-w-0 rounded-lg -mx-1.5 px-1.5 py-1 hover:bg-[#F8F5EB] transition-colors group/loc"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-[#B89B52] shrink-0" />
              <span className="truncate group-hover/loc:underline">{locationText}</span>
            </div>
            <Navigation className="w-3.5 h-3.5 text-[#075B46] shrink-0" />
          </a>
        )}
        {showEventSamparkBtn && (
          <div className="pt-1">
            <button
              type="button"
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
              className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#075B45]/35 bg-[#075B45]/8 text-xs font-semibold text-[#075B45] hover:bg-[#075B45] hover:text-white transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span>Sampark karein</span>
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

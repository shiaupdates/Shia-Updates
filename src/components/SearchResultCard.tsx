import { Calendar, Clock, MapPin, Users } from 'lucide-react';
import type {
  CommunityEvent,
  EventCategory,
  InteqalAnnouncement,
  LanguageCode,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import {
  formatReadableDate,
  formatTime12h,
  getCategoryLabel,
  getEventCategoryLabel,
} from '../utils/formatters';
import {
  extractEventDeceasedInfo,
  extractInteqalDeceasedInfo,
} from '../utils/deceasedPerson';
import {
  extractAreaLabel,
  formatConciseLocation,
  isDeceasedApplicableForDisplay,
  isFatehaEvent,
} from '../utils/eventSearch';
import { CategoryIcon, ResilientImage } from './CategoryIcon';

interface EventSearchResultCardProps {
  kind: 'event';
  event: CommunityEvent;
  category?: EventCategory;
  lang: LanguageCode;
  onSelect: (ev: CommunityEvent) => void;
}

interface InteqalSearchResultCardProps {
  kind: 'inteqal';
  item: InteqalAnnouncement;
  category?: EventCategory;
  lang: LanguageCode;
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

export function SearchResultCard(props: SearchResultCardProps) {
  const t = TRANSLATIONS[props.lang];

  if (props.kind === 'inteqal') {
    const { item, category, lang, onSelect } = props;
    const deceasedInfo = extractInteqalDeceasedInfo(item, lang);
    const deceasedSubline =
      deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel;
    const categoryHeading =
      getCategoryLabel(category, lang) || t.inteqal.sectionTitle || 'Inteqal';
    const dateLabel = item.burialDate ? formatReadableDate(item.burialDate, lang) : '';
    const timeLabel = item.burialTime ? formatTime12h(item.burialTime) : '';
    const locationLabel = buildShortVenueLocation(
      item.graveyardName,
      item.graveyardLocation,
      item.city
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
        className="group bg-[#FFFDF9] rounded-2xl border border-[#B89B52]/30 hover:border-[#075B46]/55 hover:shadow-md transition-all duration-200 cursor-pointer p-3.5 sm:p-4 flex items-start gap-3.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B46]"
      >
        {/* Left: Square Thumbnail */}
        <div className="w-20 h-20 sm:w-24 sm:h-24 aspect-square rounded-xl border border-[#B89B52]/30 bg-[#F8F5EB] overflow-hidden shrink-0">
          {item.photoUrl ? (
            <ResilientImage
              src={item.photoUrl}
              alt={deceasedInfo.name || item.deceasedName}
              className="w-full h-full object-cover object-top block transition-transform duration-200 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#075B46] via-[#064A39] to-[#043629] islamic-lattice-bg flex items-center justify-center">
              <CategoryIcon iconName="grave" className="w-7 h-7 text-[#B89B52]" />
            </div>
          )}
        </div>

        {/* Right: Structured Information (Inteqal-specific) */}
        <div className="flex-1 min-w-0 space-y-1">
          {/* Line 1: Category Name in Muted Gold */}
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8D702A] truncate">
            {categoryHeading}
          </div>

          {/* Line 2: Deceased Person's Name */}
          <h3 className="text-sm sm:text-[15px] font-bold text-[#252B29] leading-snug break-words line-clamp-2 group-hover:text-[#075B46] transition-colors">
            {deceasedInfo.name || item.deceasedName}
          </h3>

          {/* Line 3: Son of / Daughter of */}
          {deceasedSubline && (
            <div className="text-xs font-medium text-[#777A73] truncate">
              {deceasedSubline}
            </div>
          )}

          {/* Line 4: Date and Time */}
          {(dateLabel || timeLabel) && (
            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-[#252B29] tabular-nums pt-0.5">
              {dateLabel && (
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Calendar className="w-3.5 h-3.5 text-[#B89B52] shrink-0" />
                  <span className="truncate">{dateLabel}</span>
                </span>
              )}
              {timeLabel && (
                <span className="inline-flex items-center gap-1.5 shrink-0 text-[#777A73]">
                  <Clock className="w-3.5 h-3.5 text-[#B89B52] shrink-0" />
                  <span>{timeLabel}</span>
                </span>
              )}
            </div>
          )}

          {/* Line 5: Short Location Name */}
          {locationLabel && (
            <div className="flex items-center gap-1.5 text-xs text-[#777A73] min-w-0">
              <MapPin className="w-3.5 h-3.5 text-[#B89B52] shrink-0" />
              <span className="truncate">{locationLabel}</span>
            </div>
          )}
        </div>
      </article>
    );
  }

  const { event, category, lang, onSelect } = props;
  const isFateha = isFatehaEvent(event);
  const categoryText = getEventCategoryLabel(category, event, lang);
  const categoryLine =
    !isFateha && event.subcategory ? `${categoryText} · ${event.subcategory}` : categoryText;

  const deceasedInfo = extractEventDeceasedInfo(event, lang);
  const showDeceasedLine = isFateha || isDeceasedApplicableForDisplay(event, category);
  const deceasedSubline =
    deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel;

  const locationText = isFateha
    ? buildShortVenueLocation(event.venueName, event.address, event.city)
    : formatConciseLocation(event.venueName, event.address, event.city);

  const thumbSrc = isFateha ? deceasedInfo.photoUrl || event.posterUrl : event.posterUrl;

  if (isFateha) {
    const fatehaDateLabel = event.expiredDate
      ? `${t.details.expiredDate}: ${formatReadableDate(event.expiredDate, lang)}`
      : formatReadableDate(event.eventDate, lang);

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
        {/* Left: Square Thumbnail */}
        <div className="w-20 h-20 sm:w-24 sm:h-24 aspect-square rounded-xl border border-[#B89B52]/30 bg-[#F8F5EB] overflow-hidden shrink-0">
          {thumbSrc ? (
            <ResilientImage
              src={thumbSrc}
              alt={deceasedInfo.name || event.title}
              className="w-full h-full object-cover object-top block transition-transform duration-200 group-hover:scale-[1.03]"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#075B46] via-[#064A39] to-[#043629] islamic-lattice-bg flex items-center justify-center">
              <CategoryIcon
                iconName={category?.iconName || 'book'}
                className="w-7 h-7 text-[#B89B52]"
              />
            </div>
          )}
        </div>

        {/* Right: Fateha-Specific Display Hierarchy */}
        <div className="flex-1 min-w-0 space-y-1">
          {/* Line 1: Category Name in Muted Gold */}
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8D702A] truncate">
            {categoryLine}
          </div>

          {/* Line 2: Deceased Person's Name */}
          <h3 className="text-sm sm:text-[15px] font-bold text-[#252B29] leading-snug break-words line-clamp-2 group-hover:text-[#075B46] transition-colors">
            {deceasedInfo.name || event.title}
          </h3>

          {/* Line 3: Son of / Daughter of */}
          {deceasedSubline && (
            <div className="text-xs font-medium text-[#777A73] truncate">
              {deceasedSubline}
            </div>
          )}

          {/* Line 4: Relevant Fateha Date */}
          <div className="flex items-center gap-1.5 text-xs text-[#252B29] tabular-nums pt-0.5">
            <Calendar className="w-3.5 h-3.5 text-[#B89B52] shrink-0" />
            <span className="truncate">{fatehaDateLabel}</span>
          </div>

          {/* Line 5: Short Location */}
          {locationText && (
            <div className="flex items-center gap-1.5 text-xs text-[#777A73] min-w-0">
              <MapPin className="w-3.5 h-3.5 text-[#B89B52] shrink-0" />
              <span className="truncate">{locationText}</span>
            </div>
          )}
        </div>
      </article>
    );
  }

  const audienceLabel =
    event.audienceType === 'women'
      ? t.explore.audienceWomen
      : event.audienceType === 'men'
      ? t.explore.audienceMen
      : t.explore.audienceEveryone;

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

      {/* Right: 6-Line Event Information Hierarchy */}
      <div className="flex-1 min-w-0 space-y-1">
        {/* Line 1: Category Name in Small Uppercase Muted Gold */}
        <div className="text-[11px] font-semibold uppercase tracking-wider text-[#8D702A] truncate">
          {categoryLine}
        </div>

        {/* Line 2: Event Title in Bold Dark Charcoal */}
        <h3 className="text-sm sm:text-[15px] font-bold text-[#252B29] leading-snug break-words line-clamp-2 group-hover:text-[#075B46] transition-colors">
          {event.title}
        </h3>

        {/* Line 3: Deceased Person Relationship Information (Only When Applicable) */}
        {deceasedDetailText && (
          <div className="text-xs font-medium text-[#075B46] truncate">
            {deceasedDetailText}
          </div>
        )}

        {/* Line 4: Audience Indicator */}
        <div className="text-xs text-[#777A73] flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-[#B89B52] shrink-0" />
          <span className="truncate">{audienceLabel}</span>
        </div>

        {/* Line 5: Date and Time */}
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

        {/* Line 6: Short Location Name */}
        {locationText && (
          <div className="flex items-center gap-1.5 text-xs text-[#777A73] min-w-0">
            <MapPin className="w-3.5 h-3.5 text-[#B89B52] shrink-0" />
            <span className="truncate">{locationText}</span>
          </div>
        )}
      </div>
    </article>
  );
}

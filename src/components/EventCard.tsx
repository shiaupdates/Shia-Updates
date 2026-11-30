import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Pencil,
  Trash2,
  User,
  Users,
  Utensils,
} from 'lucide-react';
import type { AttendanceStatus, CommunityEvent, EventCategory, LanguageCode } from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { formatDistanceLabel, formatReadableDate, formatTime12h, getEventCategoryLabel } from '../utils/formatters';
import { getFatehaVisibilityInfo } from '../utils/fatehaPackages';
import { extractEventDeceasedInfo, isFatehaCategoryEvent } from '../utils/deceasedPerson';
import { CategoryIcon, LazyCarouselImage, ResilientImage } from './CategoryIcon';
import { DeleteConfirmationDialog } from './DeleteConfirmationDialog';

interface EventCardProps {
  event: CommunityEvent;
  category?: EventCategory;
  lang: LanguageCode;
  userRsvp?: AttendanceStatus;
  distanceKm?: number | null;
  onSelect: (event: CommunityEvent) => void;
  onEdit?: (event: CommunityEvent) => void;
  onDelete?: (event: CommunityEvent) => Promise<void> | void;
  statusLabel?: string;
  compact?: boolean;
  homeFatehaCard?: boolean;
  homeEventCard?: boolean;
  showResponseCount?: boolean;
  eagerImage?: boolean;
  carouselTrackRef?: React.RefObject<HTMLDivElement | null>;
  shouldSuppressClick?: () => boolean;
}

export function EventCard({
  event,
  category,
  lang,
  userRsvp,
  distanceKm,
  onSelect,
  onEdit,
  onDelete,
  statusLabel,
  compact = false,
  homeFatehaCard = false,
  homeEventCard = false,
  showResponseCount = false,
  eagerImage = false,
  carouselTrackRef,
  shouldSuppressClick,
}: EventCardProps) {
  const t = TRANSLATIONS[lang];
  const distText = formatDistanceLabel(distanceKm ?? null);
  const [fatehaPhotoFailed, setFatehaPhotoFailed] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    setFatehaPhotoFailed(false);
  }, [event.posterUrl, event.deceasedPhoto]);

  const audienceLabel =
    event.audienceType === 'women'
      ? t.audience.womenOnly
      : event.audienceType === 'men'
      ? t.audience.menOnly
      : t.audience.forBoth;

  const categoryText = getEventCategoryLabel(category, event, lang);
  const isFateha = isFatehaCategoryEvent(event);
  const deceasedInfo = extractEventDeceasedInfo(event, lang);
  const deceasedSubline =
    deceasedInfo.relationshipLabel || deceasedInfo.legacyNeutralFatherLabel;

  const rsvpLabel =
    userRsvp === 'yes'
      ? t.myEvents.attendingYes
      : userRsvp === 'maybe'
      ? t.myEvents.attendingMaybe
      : userRsvp === 'no'
      ? t.details.noShort
      : null;

  if (isFateha && homeFatehaCard) {
    const fatehaPhotoSrc = deceasedInfo.photoUrl || event.posterUrl;
    const showFatehaPhoto = Boolean(fatehaPhotoSrc?.trim() && !fatehaPhotoFailed);
    const primaryLocation = event.venueName?.trim() || event.city;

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
        className="group relative h-full rounded-2xl border border-[#BD984B]/65 hover:border-[#BD984B] bg-gradient-to-br from-[#FCF9F1] via-[#FAF7F0] to-[#F3E9D0] shadow-sm hover:shadow-md transition-all cursor-pointer overflow-hidden flex flex-col justify-between select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45]"
      >
        {/* Subtle Islamic Architectural / Mosque Silhouette in Bottom-Right Background */}
        <svg
          viewBox="0 0 220 140"
          aria-hidden="true"
          className="pointer-events-none select-none absolute bottom-0 right-2 w-36 h-24 sm:w-44 sm:h-28 text-[#075B45]/[0.075]"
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

        <div className="relative z-10 p-3.5 sm:p-5 flex flex-col min-[340px]:flex-row items-stretch min-[340px]:items-start gap-3 sm:gap-4">
          {/* Left Section: Rounded Portrait Photo with Gold Border */}
          {!compact && (
            <div className="w-[156px] mx-auto min-[340px]:mx-0 min-[340px]:w-[120px] sm:w-[147px] md:w-[153px] shrink-0">
              <div className="relative w-full aspect-[3/4] rounded-xl border-[1.5px] border-[#BD984B] bg-[#F4ECD7] overflow-hidden shadow-xs">
                {showFatehaPhoto ? (
                  <LazyCarouselImage
                    src={fatehaPhotoSrc}
                    alt={deceasedInfo.name || event.title}
                    eager={eagerImage}
                    scrollRootRef={carouselTrackRef}
                    placeholderClassName="bg-[#F4ECD7]"
                    onError={() => setFatehaPhotoFailed(true)}
                    className="w-full h-full object-cover object-top block transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#075B45] via-[#054635] to-[#043D2E] islamic-lattice-bg flex items-center justify-center p-2.5 text-center">
                    <CategoryIcon
                      iconName={category?.iconName || 'prayer_hands'}
                      className="w-7 h-7 sm:w-8 sm:h-8 text-[#BD984B]"
                    />
                  </div>
                )}
                {event.status === 'cancelled' && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                    <span className="text-xs font-semibold text-white tracking-wide">
                      {t.statusLabels.cancelled}
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Right Section: Structured Fateha Details */}
          <div className="flex-1 min-w-0 space-y-2">
            <div className="space-y-1">
              <h3 className="text-[15px] sm:text-lg font-bold text-[#075B45] leading-snug break-words group-hover:text-[#054635] transition-colors">
                {deceasedInfo.name || event.title}
              </h3>
              {deceasedSubline && (
                <p className="text-xs sm:text-sm font-medium text-[#263238] leading-snug break-words">
                  {deceasedSubline}
                </p>
              )}
            </div>

            {/* Thin Gold Horizontal Separator */}
            <div
              aria-hidden="true"
              className="h-[1px] w-full bg-gradient-to-r from-[#BD984B]/85 via-[#BD984B]/45 to-transparent"
            />

            <div className="space-y-1.5 text-xs sm:text-sm text-[#263238]">
              <div className="flex items-start gap-2 min-w-0">
                <Calendar className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#BD984B] mt-0.5 shrink-0" />
                <span className="font-medium tabular-nums break-words">
                  {event.expiredDate
                    ? `${t.details.expiredDate}: ${formatReadableDate(event.expiredDate, lang)}`
                    : formatReadableDate(event.eventDate, lang)}
                </span>
              </div>

              {primaryLocation && (
                <div className="flex items-start gap-2 min-w-0">
                  <MapPin className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#BD984B] mt-0.5 shrink-0" />
                  <div className="min-w-0 font-semibold text-[#263238] leading-snug break-words">
                    {primaryLocation}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  }

  if (homeEventCard && !isFateha) {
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
        className="group bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 overflow-hidden hover:border-[#075B45]/50 hover:shadow-md transition-all cursor-pointer flex flex-col focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45]"
      >
        {/* 1. Image */}
        {!compact && (
          <div className="relative aspect-[16/9] bg-[#F4EFE2] overflow-hidden">
            <ResilientImage
              src={event.posterUrl}
              alt={event.title}
              fallbackTitle={event.title}
              className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
            />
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
            {/* 2. Title of the event (+ Deceased tribute when applicable) */}
            <div className="space-y-2">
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
                      <div className="text-[11px] sm:text-xs font-medium text-[#4E5B61] leading-snug truncate">
                        {deceasedSubline}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* 3. Date and Time next to each other */}
            <div className="flex items-center justify-between gap-2.5 text-xs sm:text-sm min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[#263238] font-medium min-w-0">
                <Calendar className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                <span className="tabular-nums truncate">{dateText}</span>
              </div>
              {timeText && (
                <div className="inline-flex items-center gap-1.5 text-[#4E5B61] min-w-0 shrink-0">
                  <Clock className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                  <span className="tabular-nums whitespace-nowrap">{timeText}</span>
                </div>
              )}
            </div>

            {/* 4. Event Category and Type of event next to each other */}
            <div className="flex items-center justify-between gap-2.5 text-xs font-medium min-w-0">
              <div className="inline-flex items-center gap-1.5 text-[#075B45] min-w-0 flex-1">
                <CategoryIcon
                  iconName={category?.iconName || 'calendar'}
                  className="w-3.5 h-3.5 text-[#BD984B] shrink-0"
                />
                <span className="truncate">
                  {categoryText}
                  {event.subcategory ? ` · ${event.subcategory}` : ''}
                </span>
              </div>
              <div className="inline-flex items-center gap-1 text-[#4E5B61] shrink-0 whitespace-nowrap">
                <Users className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                <span>{audienceLabel}</span>
              </div>
            </div>
          </div>

          {/* 5. Location */}
          {(event.venueName || event.city || distText) && (
            <div className="pt-2.5 border-t border-[#BD984B]/20 flex items-center gap-1.5 min-w-0 text-xs sm:text-sm text-[#4E5B61]">
              <MapPin className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
              <span className="truncate">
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
          )}
        </div>
      </article>
    );
  }

  return (
    <>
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
      className="group bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 overflow-hidden hover:border-[#075B45]/50 hover:shadow-md transition-all cursor-pointer flex flex-col justify-between focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45]"
    >
      <div>
        {!compact && (
          <div className="relative aspect-[16/9] bg-[#F4EFE2] overflow-hidden">
            <ResilientImage
              src={isFateha ? deceasedInfo.photoUrl || event.posterUrl : event.posterUrl}
              alt={event.title}
              fallbackTitle={event.title}
              className={`w-full h-full object-cover ${
                isFateha ? 'object-top ' : ''
              }transition-transform duration-300 group-hover:scale-[1.03]`}
            />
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
          {/* Quiet unboxed metadata line */}
          <div className="flex items-center justify-between gap-2 text-xs text-[#4E5B61]">
            <div className="flex items-center gap-1.5 font-medium text-[#075B45] min-w-0">
              <CategoryIcon iconName={category?.iconName || 'calendar'} className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
              <span className="truncate">
                {categoryText}
                {event.subcategory ? ` · ${event.subcategory}` : ''}
              </span>
              {!isFateha && (
                <>
                  <span aria-hidden="true" className="text-[#BD984B]">·</span>
                  <span className="text-[#4E5B61] truncate">{audienceLabel}</span>
                </>
              )}
            </div>
            {!isFateha && userRsvp && (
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
          </div>

          {isFateha ? (
            <div className="flex items-start gap-2.5">
              {compact && deceasedInfo.photoUrl && (
                <div className="w-10 h-12 rounded-lg border border-[#BD984B]/60 bg-[#F4ECD7] overflow-hidden shrink-0">
                  <img
                    src={deceasedInfo.photoUrl}
                    alt={deceasedInfo.name || event.title}
                    loading="lazy"
                    className="w-full h-full object-cover object-top block"
                  />
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-0.5">
                <h3 className="text-base sm:text-lg font-semibold text-[#263238] leading-snug line-clamp-2 group-hover:text-[#075B45] transition-colors">
                  {deceasedInfo.name || event.title}
                </h3>
                {deceasedSubline && (
                  <p className="text-xs sm:text-sm font-medium text-[#4E5B61] leading-snug break-words">
                    {deceasedSubline}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-2">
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
                      <div className="text-[11px] sm:text-xs font-medium text-[#4E5B61] leading-snug truncate">
                        {deceasedSubline}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="space-y-1.5 text-xs sm:text-sm text-[#4E5B61]">
            <div className="flex items-center gap-2">
              <Calendar className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
              <span className="tabular-nums truncate text-[#263238]">
                {isFateha && event.expiredDate
                  ? `${t.details.expiredDate}: ${formatReadableDate(event.expiredDate, lang)}`
                  : `${formatReadableDate(event.eventDate, lang)}${
                      event.endDate && event.endDate !== event.eventDate
                        ? ` – ${formatReadableDate(event.endDate, lang)}`
                        : ''
                    }`}
              </span>
            </div>
            {isFateha ? null : (
              event.startTime && (
                <div className="flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                  <span className="tabular-nums">
                    {event.endTime
                      ? `${formatTime12h(event.startTime)} – ${formatTime12h(event.endTime)}`
                      : formatTime12h(event.startTime)}
                  </span>
                </div>
              )
            )}
            {event.preacherName && (
              <div className="flex items-center gap-2">
                <User className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                <span className="truncate">{event.preacherName}</span>
              </div>
            )}
            {(event.venueName || event.city || (!isFateha && distText)) && (
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                <span className="truncate">
                  {isFateha
                    ? event.venueName || event.city
                    : [event.venueName, event.city].filter(Boolean).join(', ')}
                </span>
                {!isFateha && distText && (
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
            )}
          </div>
        </div>
      </div>

      {/* Organizer / Publisher Response Breakdown (Published Event Section only) */}
      {showResponseCount && !isFateha && (
        <div className="mx-4 sm:mx-5 mb-3 px-3 py-2.5 rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 space-y-2 tabular-nums">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[#075B45]">
            <span>{t.organizer.attendanceReports}</span>
            <span className="text-[#4E5B61]">
              {t.details.totalResponses}:{' '}
              <strong className="text-[#263238]">{event.totalResponses}</strong>
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center pt-1.5 border-t border-[#BD984B]/20">
            <div>
              <div className="text-[10px] font-medium text-[#4E5B61] truncate">
                {t.myEvents.attendingYes}
              </div>
              <div className="text-sm font-bold text-[#075B45]">{event.yesCount}</div>
            </div>
            <div>
              <div className="text-[10px] font-medium text-[#4E5B61] truncate">
                {t.details.maybeShort}
              </div>
              <div className="text-sm font-bold text-[#755718]">{event.maybeCount}</div>
            </div>
            <div>
              <div className="text-[10px] font-medium text-[#4E5B61] truncate">
                {t.details.noShort}
              </div>
              <div className="text-sm font-bold text-[#4E5B61]">{event.noCount}</div>
            </div>
          </div>
        </div>
      )}

      {/* Footer summary line */}
      <div className="px-4 sm:px-5 py-3 border-t border-[#BD984B]/25 bg-[#FAF7F0]/55 flex items-center justify-between gap-3 text-xs text-[#4E5B61]">
        <div className="min-w-0 flex items-center gap-2">
          {event.organizerName && (
            <span className="truncate font-medium text-[#263238]">{event.organizerName}</span>
          )}
          {statusLabel && (
            <>
              {event.organizerName && (
                <span aria-hidden="true" className="text-[#BD984B] shrink-0">·</span>
              )}
              <span className="font-semibold text-[#755718] shrink-0 whitespace-nowrap">
                {statusLabel}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2.5 shrink-0 tabular-nums">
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
          {onEdit && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEdit(event);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-xs font-semibold text-[#075B45] hover:bg-[#075B45] hover:text-[#FAF7F0] hover:border-[#075B45] transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Pencil className="w-3 h-3" />
              <span>{t.actions.edit}</span>
            </button>
          )}
          {onDelete && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setDeleteError(null);
                setConfirmingDelete(true);
              }}
              className="min-h-[36px] px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-700 hover:bg-red-700 hover:text-white hover:border-red-700 transition-colors inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3 h-3" />
              <span>{t.actions.delete}</span>
            </button>
          )}
        </div>
      </div>
    </article>

    {onDelete && (
      <DeleteConfirmationDialog
        isOpen={confirmingDelete}
        itemTitle={event.title}
        confirmLabel={t.actions.delete}
        cancelLabel={t.actions.cancel}
        isDeleting={deleting}
        errorMessage={deleteError}
        onCancel={() => {
          setConfirmingDelete(false);
          setDeleteError(null);
        }}
        onConfirm={async () => {
          setDeleting(true);
          setDeleteError(null);
          try {
            await onDelete(event);
            setConfirmingDelete(false);
          } catch (err) {
            setDeleteError(
              err instanceof Error && err.message
                ? err.message
                : 'Could not delete this event. Please verify your permissions and try again.'
            );
          } finally {
            setDeleting(false);
          }
        }}
      />
    )}
    </>
  );
}

/**
 * Homepage-Exclusive Horizontal Swipeable Fateha Carousel.
 * Mirrors HomeInteqalCarousel: native touch swipe, mouse drag-to-scroll, snap, and prev/next arrows.
 */
export function HomeFatehaCarousel({
  events,
  categoryMap,
  lang,
  getDistanceKm,
  onSelect,
}: {
  events: CommunityEvent[];
  categoryMap: Record<string, EventCategory>;
  lang: LanguageCode;
  getDistanceKm: (ev: CommunityEvent) => number | null;
  onSelect: (event: CommunityEvent) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const suppressClickUntilRef = useRef<number>(0);
  const [isDragging, setIsDragging] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(events.length > 1);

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
  }, [events.length, updateScrollArrows]);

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
    if (e.pointerType !== 'mouse' || e.button !== 0 || events.length <= 1) return;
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

  const isSingle = events.length === 1;

  return (
    <div className="relative group/carousel">
      {!isSingle && canScrollLeft && (
        <button
          type="button"
          onClick={() => scrollByCard(-1)}
          aria-label="Previous Fateha card"
          className="hidden sm:flex items-center justify-center w-10 h-10 rounded-full bg-[#FFFDF8]/95 border border-[#BD984B]/60 text-[#075B45] shadow-md hover:bg-[#075B45] hover:text-[#FAF7F0] transition-colors absolute left-2 top-1/2 -translate-y-1/2 z-20 cursor-pointer"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      )}

      {!isSingle && canScrollRight && (
        <button
          type="button"
          onClick={() => scrollByCard(1)}
          aria-label="Next Fateha card"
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
        aria-label="Fateha horizontal carousel"
        className={`flex items-stretch gap-3.5 sm:gap-5 overflow-x-auto overscroll-x-contain snap-x snap-mandatory scroll-smooth no-scrollbar pb-1 ${
          isDragging ? 'cursor-grabbing' : events.length > 1 ? 'sm:cursor-grab' : ''
        }`}
      >
        {events.map((ev, idx) => (
          <div
            key={ev.id}
            className={
              isSingle
                ? 'w-full max-w-2xl shrink-0 snap-start'
                : 'w-[88%] sm:w-[400px] md:w-[440px] lg:w-[475px] shrink-0 snap-start'
            }
          >
            <EventCard
              event={ev}
              category={categoryMap[ev.categoryId]}
              lang={lang}
              distanceKm={getDistanceKm(ev)}
              onSelect={onSelect}
              homeFatehaCard
              eagerImage={idx < 2}
              carouselTrackRef={trackRef}
              shouldSuppressClick={() => Date.now() < suppressClickUntilRef.current}
            />
          </div>
        ))}
      </div>
    </div>
  );
}

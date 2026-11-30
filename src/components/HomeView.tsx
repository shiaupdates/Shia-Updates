import { useMemo } from 'react';
import { ArrowRight, LocateFixed, MapPin } from 'lucide-react';
import type {
  AttendanceStatus,
  AudienceFilter,
  CommunityEvent,
  EventCategory,
  InteqalAnnouncement,
  LanguageCode,
  PromotionalBanner,
  UserGeoLocation,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import {
  getCategoryLabel,
  getDistanceToEventKm,
  getTodayDateStr,
  isEventOnDate,
  isEventWithinRadius,
  isPastEvent,
  MAX_EVENT_RADIUS_KM,
} from '../utils/formatters';
import { isInteqalPubliclyActive, resolveTimestampMs } from '../utils/inteqalExpiry';
import { isFatehaEvent } from '../utils/eventSearch';
import { CategoryIcon, ManBeardIcon, WomanHijabIcon } from './CategoryIcon';
import { EventCard, HomeFatehaCarousel } from './EventCard';
import { HomeInteqalCarousel } from './InteqalViews';
import { PromoCarousel } from './PromoCarousel';

interface HomeViewProps {
  events: CommunityEvent[];
  categories: EventCategory[];
  banners: PromotionalBanner[];
  inteqalAnnouncements?: InteqalAnnouncement[];
  lang: LanguageCode;
  selectedCity: string;
  userLocation: UserGeoLocation;
  locatingGps?: boolean;
  onUseCurrentGps: () => void;
  onOpenCitySelector?: () => void;
  audienceFilter: AudienceFilter;
  userAttendanceMap: Record<string, AttendanceStatus>;
  onAudienceChange: (aud: AudienceFilter) => void;
  onSelectEvent: (ev: CommunityEvent) => void;
  onSelectInteqal?: (item: InteqalAnnouncement) => void;
  onBannerClick: (banner: PromotionalBanner) => void;
  onBrowseCategory: (categoryId: string) => void;
  onViewAllEvents: () => void;
  onOpenInteqalForm?: () => void;
}

export function HomeView({
  events,
  categories,
  banners,
  inteqalAnnouncements = [],
  lang,
  selectedCity,
  userLocation,
  locatingGps = false,
  onUseCurrentGps,
  onOpenCitySelector,
  audienceFilter,
  userAttendanceMap,
  onAudienceChange,
  onSelectEvent,
  onSelectInteqal,
  onBannerClick,
  onBrowseCategory,
  onViewAllEvents,
  onOpenInteqalForm,
}: HomeViewProps) {
  const t = TRANSLATIONS[lang];
  const todayStr = getTodayDateStr();

  const categoryMap = useMemo(() => {
    const m: Record<string, EventCategory> = {};
    for (const c of categories) m[c.id] = c;
    return m;
  }, [categories]);

  const activeBanners = useMemo(() => {
    return banners.filter(
      (b) =>
        b.status === 'active' &&
        b.placement === 'home_carousel' &&
        (!b.city || b.city === 'All' || b.city.toLowerCase() === selectedCity.toLowerCase() || b.type !== 'sponsored')
    );
  }, [banners, selectedCity]);

  const radiusEvents = useMemo(() => {
    return events.filter((ev) => {
      if (ev.status !== 'published') return false;
      if (!isEventWithinRadius(ev, userLocation, MAX_EVENT_RADIUS_KM)) return false;
      if (audienceFilter === 'all') return true;
      return ev.audienceType === audienceFilter;
    });
  }, [events, userLocation, audienceFilter]);

  const todaysEvents = useMemo(() => {
    return radiusEvents.filter((ev) => !isFatehaEvent(ev) && isEventOnDate(ev, todayStr));
  }, [radiusEvents, todayStr]);

  const upcomingEvents = useMemo(() => {
    return radiusEvents.filter(
      (ev) => !isFatehaEvent(ev) && !isPastEvent(ev, todayStr) && !isEventOnDate(ev, todayStr)
    );
  }, [radiusEvents, todayStr]);

  const popularEvents = useMemo(() => {
    return [...radiusEvents]
      .filter((ev) => !isFatehaEvent(ev) && !isPastEvent(ev, todayStr))
      .sort((a, b) => b.yesCount + b.totalResponses - (a.yesCount + a.totalResponses))
      .slice(0, 3);
  }, [radiusEvents, todayStr]);

  const activeFateha = useMemo(() => {
    return events
      .filter(
        (ev) =>
          ev.status === 'published' &&
          isEventWithinRadius(ev, userLocation, MAX_EVENT_RADIUS_KM) &&
          isFatehaEvent(ev) &&
          !isPastEvent(ev, todayStr)
      )
      .sort((a, b) => {
        const aTime = resolveTimestampMs(a.createdAt) ?? resolveTimestampMs(a.updatedAt) ?? 0;
        const bTime = resolveTimestampMs(b.createdAt) ?? resolveTimestampMs(b.updatedAt) ?? 0;
        if (bTime !== aTime) return bTime - aTime;
        const dateCmp = (b.expiredDate || b.eventDate || '').localeCompare(
          a.expiredDate || a.eventDate || ''
        );
        if (dateCmp !== 0) return dateCmp;
        return (b.id || '').localeCompare(a.id || '');
      });
  }, [events, userLocation, todayStr]);

  const activeInteqal = useMemo(() => {
    return inteqalAnnouncements
      .filter((item) => isInteqalPubliclyActive(item))
      .sort((a, b) => {
        const aTime = resolveTimestampMs(a.createdAt) ?? resolveTimestampMs(a.updatedAt) ?? 0;
        const bTime = resolveTimestampMs(b.createdAt) ?? resolveTimestampMs(b.updatedAt) ?? 0;
        if (bTime !== aTime) return bTime - aTime;
        const dateCmp = (b.burialDate || '').localeCompare(a.burialDate || '');
        if (dateCmp !== 0) return dateCmp;
        return (b.id || '').localeCompare(a.id || '');
      });
  }, [inteqalAnnouncements]);

  const audienceOptions: Array<{ value: AudienceFilter; label: string }> = [
    { value: 'all', label: t.audience.all },
    { value: 'women', label: t.audience.women },
    { value: 'men', label: t.audience.men },
    { value: 'both', label: t.audience.both },
  ];

  return (
    <div className="space-y-5 sm:space-y-6">
      <div className="space-y-2.5 sm:space-y-3">
        {/* 1. Top Promotional Carousel */}
        <PromoCarousel
          banners={activeBanners.length > 0 ? activeBanners : banners}
          lang={lang}
          onBannerClick={onBannerClick}
        />

        {/* 2. 72 km Location Scope Bar */}
        <section aria-label="Location Scope" className="flex items-center justify-between sm:justify-start gap-2.5 text-xs sm:text-sm font-medium text-[#4E5B61] min-w-0 pt-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            <MapPin className="w-4 h-4 text-[#BD984B] shrink-0" />
            <span className="truncate">
              {t.location.withinRadius}{' '}
              {onOpenCitySelector ? (
                <button
                  type="button"
                  onClick={onOpenCitySelector}
                  className="font-semibold text-[#075B45] hover:underline cursor-pointer"
                >
                  {userLocation.label}
                </button>
              ) : (
                <span className="font-semibold text-[#075B45]">{userLocation.label}</span>
              )}
            </span>
          </div>
          <button
            type="button"
            disabled={locatingGps}
            onClick={onUseCurrentGps}
            className="min-h-[36px] px-3 py-1 rounded-xl border border-[#BD984B]/45 bg-[#FFFDF8] hover:border-[#075B45]/50 hover:bg-[#F4EFE2] text-xs font-semibold text-[#075B45] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60 transition-colors"
          >
            <LocateFixed className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
            <span>{locatingGps ? t.location.detectingGps : t.location.useCurrentGps}</span>
          </button>
        </section>
      </div>

      {/* 3. Inteqal Announcements Section (Published Listings — Nationwide, Before Today's Events) */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <svg
              viewBox="0 0 24 24"
              className="w-[17.6px] h-[17.6px] sm:w-[19.8px] sm:h-[19.8px] text-[#BD984B] shrink-0"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 2.5L21.5 12L12 21.5L2.5 12L12 2.5Z" />
            </svg>
            <h2 className="text-xl sm:text-2xl font-bold text-[#075B45] tracking-tight truncate">
              {t.inteqal.sectionTitle}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onBrowseCategory('cat_intaqal')}
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#075B45] hover:text-[#054635] hover:underline cursor-pointer whitespace-nowrap shrink-0 min-h-[36px]"
          >
            <span>{t.actions.viewAll}</span>
            <ArrowRight className="w-4 h-4 text-[#BD984B]" />
          </button>
        </div>

        {activeInteqal.length === 0 ? (
          <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 p-6 text-sm text-[#4E5B61] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs">
            <span>{t.inteqal.noListings}</span>
            {onOpenInteqalForm && (
              <button
                type="button"
                onClick={onOpenInteqalForm}
                className="text-sm font-semibold text-[#075B45] hover:underline self-start cursor-pointer"
              >
                {t.inteqal.postButton}
              </button>
            )}
          </div>
        ) : (
          <HomeInteqalCarousel
            items={activeInteqal}
            lang={lang}
            onSelect={(selected) => onSelectInteqal?.(selected)}
          />
        )}
      </section>

      {/* 3b. Fateha Horizontal Swipeable Section */}
      {activeFateha.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2.5 min-w-0">
              <svg
                viewBox="0 0 24 24"
                className="w-[17.6px] h-[17.6px] sm:w-[19.8px] sm:h-[19.8px] text-[#BD984B] shrink-0"
                fill="currentColor"
                aria-hidden="true"
              >
                <path d="M12 2.5L21.5 12L12 21.5L2.5 12L12 2.5Z" />
              </svg>
              <h2 className="text-xl sm:text-2xl font-bold text-[#075B45] tracking-tight truncate">
                {getCategoryLabel(categoryMap['cat_fateha'], lang) || 'Fateha'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onBrowseCategory('cat_fateha')}
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#075B45] hover:text-[#054635] hover:underline cursor-pointer whitespace-nowrap shrink-0 min-h-[36px]"
            >
              <span>{t.actions.viewAll}</span>
              <ArrowRight className="w-4 h-4 text-[#BD984B]" />
            </button>
          </div>

          <HomeFatehaCarousel
            events={activeFateha}
            categoryMap={categoryMap}
            lang={lang}
            getDistanceKm={(ev) => getDistanceToEventKm(ev, userLocation)}
            onSelect={onSelectEvent}
          />
        </section>
      )}

      {/* 3c. Audience Filter Bar (All Events, Women, Men, Both) */}
      <section aria-label="Event Audience Filter" className="flex items-center">
        <div className="grid grid-cols-4 sm:inline-flex items-center gap-1 p-1 bg-[#F2ECE0] border border-[#BD984B]/35 rounded-xl w-full sm:w-auto">
          {audienceOptions.map((opt) => {
            const active = audienceFilter === opt.value;
            const iconColor = active ? 'text-[#BD984B]' : 'text-[#075B45]';
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onAudienceChange(opt.value)}
                className={`min-h-[44px] px-2 sm:px-3.5 py-1.5 sm:py-2 rounded-lg text-[11px] sm:text-sm font-semibold transition-all cursor-pointer flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 leading-tight ${
                  active
                    ? 'bg-[#075B45] text-[#FAF7F0] shadow-xs border border-[#BD984B]/40'
                    : 'text-[#263238] hover:text-[#075B45]'
                }`}
              >
                {opt.value === 'women' && (
                  <WomanHijabIcon className={`w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0 ${iconColor}`} />
                )}
                {opt.value === 'men' && (
                  <ManBeardIcon className={`w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0 ${iconColor}`} />
                )}
                {opt.value === 'both' && (
                  <span className={`inline-flex items-center gap-0.5 shrink-0 ${iconColor}`}>
                    <WomanHijabIcon className="w-4 h-4 sm:w-[17px] sm:h-[17px]" />
                    <ManBeardIcon className="w-4 h-4 sm:w-[17px] sm:h-[17px]" />
                  </span>
                )}
                <span className="truncate max-w-full">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Today's Events (Within 72 km) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <svg
              viewBox="0 0 24 24"
              className="w-[17.6px] h-[17.6px] sm:w-[19.8px] sm:h-[19.8px] text-[#BD984B] shrink-0"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 2.5L21.5 12L12 21.5L2.5 12L12 2.5Z" />
            </svg>
            <h2 className="text-xl sm:text-2xl font-bold text-[#075B45] tracking-tight truncate">
              {t.home.todaysEvents}
            </h2>
          </div>
          <button
            type="button"
            onClick={onViewAllEvents}
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#075B45] hover:text-[#054635] hover:underline cursor-pointer whitespace-nowrap shrink-0 min-h-[36px]"
          >
            <span>{t.actions.viewAll}</span>
            <ArrowRight className="w-4 h-4 text-[#BD984B]" />
          </button>
        </div>

        {todaysEvents.length === 0 ? (
          <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 p-6 text-sm text-[#4E5B61] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-xs">
            <span>{t.home.noTodayEvents}</span>
            <button
              type="button"
              onClick={onViewAllEvents}
              className="text-sm font-semibold text-[#075B45] hover:underline self-start cursor-pointer"
            >
              {t.actions.viewAll}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {todaysEvents.map((ev) => (
              <EventCard
                key={ev.id}
                event={ev}
                category={categoryMap[ev.categoryId]}
                lang={lang}
                userRsvp={userAttendanceMap[ev.id]}
                distanceKm={getDistanceToEventKm(ev, userLocation)}
                onSelect={onSelectEvent}
                homeFatehaCard
                homeEventCard
              />
            ))}
          </div>
        )}
      </section>

      {/* 4. Category Tabs */}
      <section aria-label={t.home.browseCategories}>
        <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">
          {categories
            .filter((c) => c.isActive)
            .map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => onBrowseCategory(cat.id)}
                className="min-h-[46px] px-4 py-2.5 rounded-xl bg-[#FFFDF8] border border-[#BD984B]/40 hover:border-[#075B45] hover:bg-[#075B45]/[0.06] text-[#263238] inline-flex items-center gap-2.5 text-sm font-medium transition-colors shrink-0 cursor-pointer whitespace-nowrap shadow-xs"
              >
                <span
                  className="w-7 h-7 rounded-lg flex items-center justify-center text-[#FAF7F0] shrink-0 border border-[#BD984B]/30"
                  style={{ backgroundColor: cat.colorHex || '#075B45' }}
                >
                  <CategoryIcon iconName={cat.iconName} className="w-4 h-4" />
                </span>
                <span>{getCategoryLabel(cat, lang)}</span>
              </button>
            ))}
        </div>
      </section>

      {/* 5. Upcoming Events Within 72 km */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <svg
              viewBox="0 0 24 24"
              className="w-[17.6px] h-[17.6px] sm:w-[19.8px] sm:h-[19.8px] text-[#BD984B] shrink-0"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 2.5L21.5 12L12 21.5L2.5 12L12 2.5Z" />
            </svg>
            <h2 className="text-xl sm:text-2xl font-bold text-[#075B45] tracking-tight truncate">
              {t.home.upcomingEvents} — {userLocation.label}
            </h2>
          </div>
          <button
            type="button"
            onClick={onViewAllEvents}
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#075B45] hover:text-[#054635] hover:underline cursor-pointer whitespace-nowrap shrink-0 min-h-[36px]"
          >
            <span>{t.actions.viewAll}</span>
            <ArrowRight className="w-4 h-4 text-[#BD984B]" />
          </button>
        </div>

        {upcomingEvents.length === 0 ? (
          <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 p-6 text-sm text-[#4E5B61] shadow-xs">
            {radiusEvents.length === 0 ? t.location.noEventsInRadius : t.home.noUpcomingEvents}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {upcomingEvents.map((ev) => (
              <EventCard
                key={ev.id}
                event={ev}
                category={categoryMap[ev.categoryId]}
                lang={lang}
                userRsvp={userAttendanceMap[ev.id]}
                distanceKm={getDistanceToEventKm(ev, userLocation)}
                onSelect={onSelectEvent}
                homeFatehaCard
                homeEventCard
              />
            ))}
          </div>
        )}
      </section>

      {/* 6. Popular Community Events Within 72 km */}
      {popularEvents.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <svg
              viewBox="0 0 24 24"
              className="w-[17.6px] h-[17.6px] sm:w-[19.8px] sm:h-[19.8px] text-[#BD984B] shrink-0"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 2.5L21.5 12L12 21.5L2.5 12L12 2.5Z" />
            </svg>
            <h2 className="text-xl sm:text-2xl font-bold text-[#075B45] tracking-tight truncate">
              {t.home.popularEvents}
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {popularEvents.map((ev) => (
              <EventCard
                key={ev.id}
                event={ev}
                category={categoryMap[ev.categoryId]}
                lang={lang}
                userRsvp={userAttendanceMap[ev.id]}
                distanceKm={getDistanceToEventKm(ev, userLocation)}
                onSelect={onSelectEvent}
                homeFatehaCard
                homeEventCard
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

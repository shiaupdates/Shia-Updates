import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  ChevronDown,
  ChevronUp,
  Clock,
  ExternalLink,
  MapPin,
  Phone,
  Store,
  Users,
  X,
} from 'lucide-react';
import type {
  AttendanceStatus,
  AudienceFilter,
  AudienceType,
  BusinessProfile,
  CommunityEvent,
  EventCategory,
  HijriMonthStartRecord,
  InteqalAnnouncement,
  LanguageCode,
  PromotionalBanner,
  UserGeoLocation,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import {
  formatTime12h,
  getCategoryLabel,
  getDistanceToEventKm,
  getTodayDateStr,
  isEventOnDate,
  isEventWithinRadius,
  MAX_EVENT_RADIUS_KM,
  sanitizeExternalBannerUrl,
} from '../utils/formatters';
import { isEventEnded, isEventPubliclyActive } from '../utils/eventExpiry';
import { isInteqalPubliclyActive, resolveTimestampMs } from '../utils/inteqalExpiry';
import { isFatehaEvent } from '../utils/eventSearch';
import { computeShiaNamazSchedule, getNextUpcomingNamaz } from '../utils/namazTimes';
import { CategoryIcon, ManBeardIcon, WomanHijabIcon } from './CategoryIcon';
import type { ContactRequestTarget } from './ContactRequestModal';
import { EventCard, HomeFatehaCarousel } from './EventCard';
import { PeekCarousel } from './PeekCarousel';
import { HomeInteqalCarousel } from './InteqalViews';
import { PromoCarousel } from './PromoCarousel';

interface HomeViewProps {
  events: CommunityEvent[];
  categories: EventCategory[];
  banners: PromotionalBanner[];
  businesses?: BusinessProfile[];
  inteqalAnnouncements?: InteqalAnnouncement[];
  hijriMonthStarts?: HijriMonthStartRecord[];
  lang: LanguageCode;
  selectedCity: string;
  userLocation: UserGeoLocation;
  radiusKm?: number;
  locatingGps?: boolean;
  onUseCurrentGps?: () => void;
  onOpenBusinessAd?: () => void;
  audienceFilter: AudienceFilter;
  userAttendanceMap: Record<string, AttendanceStatus>;
  currentUid?: string | null;
  onOpenContactRequest?: (target: ContactRequestTarget) => void;
  onAudienceChange: (aud: AudienceFilter) => void;
  onSelectEvent: (ev: CommunityEvent) => void;
  onSelectInteqal?: (item: InteqalAnnouncement) => void;
  onSelectInteqalById?: (inteqalId: string) => void;
  onBannerClick: (banner: PromotionalBanner) => void;
  onBrowseCategory: (categoryId: string) => void;
  onViewAllEvents: () => void;
}

interface CommunityBrandCardItem {
  id: string;
  name: string;
  category: string;
  city: string;
  country?: string;
  address?: string;
  contactNumber?: string;
  websiteUrl?: string;
  socialLinks?: string;
  subtitle?: string;
  badgeLabel: string;
}

const NEXT_PRAYER_DISPLAY: Record<'fajr' | 'dhuhr' | 'maghrib' | 'isha', string> = {
  fajr: 'Fajr',
  dhuhr: 'Zuhr',
  maghrib: 'Maghrib',
  isha: 'Isha',
};

function formatCountdownMinutes(diffMinutes: number): string {
  const safeMins = Math.max(1, Math.round(diffMinutes));
  const hours = Math.floor(safeMins / 60);
  const mins = safeMins % 60;
  if (hours === 0) return `in ${mins}m`;
  if (mins === 0) return `in ${hours}h`;
  return `in ${hours}h ${mins}m`;
}

export function HomeView({
  events,
  categories,
  banners,
  businesses = [],
  inteqalAnnouncements = [],
  hijriMonthStarts = [],
  lang,
  selectedCity,
  userLocation,
  radiusKm = MAX_EVENT_RADIUS_KM,
  onOpenBusinessAd,
  audienceFilter,
  userAttendanceMap,
  currentUid,
  onOpenContactRequest,
  onAudienceChange,
  onSelectEvent,
  onSelectInteqal,
  onSelectInteqalById,
  onBannerClick,
  onBrowseCategory,
  onViewAllEvents,
}: HomeViewProps) {
  const t = TRANSLATIONS[lang];
  const todayStr = getTodayDateStr();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [namazExpanded, setNamazExpanded] = useState(false);
  const [showAllBrandsModal, setShowAllBrandsModal] = useState(false);
  const [selectedBrand, setSelectedBrand] = useState<CommunityBrandCardItem | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const activeNamazCity = useMemo(() => {
    if (userLocation.source === 'gps' && userLocation.label) {
      const match = /\(([^)]+)\)/.exec(userLocation.label);
      if (match?.[1]?.trim()) return match[1].trim();
    }
    return selectedCity || 'Mumbai';
  }, [userLocation.source, userLocation.label, selectedCity]);

  const namazSchedule = useMemo(
    () => computeShiaNamazSchedule(activeNamazCity, new Date(nowMs)),
    [activeNamazCity, nowMs]
  );

  const nextNamaz = useMemo(
    () => getNextUpcomingNamaz(namazSchedule, nowMs),
    [namazSchedule, nowMs]
  );

  const categoryMap = useMemo(() => {
    const m: Record<string, EventCategory> = {};
    for (const c of categories) m[c.id] = c;
    return m;
  }, [categories]);

  const activeBanners = useMemo(() => {
    return banners
      .filter(
        (b) =>
          b.status === 'active' &&
          b.placement === 'home_carousel' &&
          (!b.endDate || b.endDate >= todayStr) &&
          (!b.city ||
            b.city === 'All' ||
            b.city.toLowerCase() === selectedCity.toLowerCase() ||
            b.type !== 'sponsored')
      )
      .slice(0, 5);
  }, [banners, selectedCity, todayStr]);

  const communityBrands = useMemo<CommunityBrandCardItem[]>(() => {
    const seenNames = new Set<string>();
    const list: CommunityBrandCardItem[] = [];

    for (const biz of businesses) {
      if (biz.status !== 'active') continue;
      const key = biz.businessName.trim().toLowerCase();
      if (!key || seenNames.has(key)) continue;
      seenNames.add(key);
      list.push({
        id: biz.id,
        name: biz.businessName,
        category: biz.category,
        city: biz.city,
        country: biz.country,
        address: biz.address,
        contactNumber: biz.contactNumber,
        websiteUrl: sanitizeExternalBannerUrl(biz.websiteUrl) || undefined,
        socialLinks: biz.socialLinks,
        badgeLabel: t.home.sponsored,
      });
    }

    for (const b of banners) {
      if (b.status !== 'active' || b.type !== 'sponsored') continue;
      const displayName = (b.businessName || b.title || '').trim();
      const key = displayName.toLowerCase();
      if (!key || seenNames.has(key)) continue;
      seenNames.add(key);
      list.push({
        id: `banner_brand_${b.id}`,
        name: displayName,
        category: b.businessCategory || t.home.sponsored,
        city: b.city,
        contactNumber: b.contactDetails,
        websiteUrl: sanitizeExternalBannerUrl(b.linkUrl) || undefined,
        subtitle: b.subtitle,
        badgeLabel: t.home.sponsored,
      });
    }

    return list;
  }, [businesses, banners, t.home.sponsored]);

  const radiusEvents = useMemo(() => {
    return events.filter((ev) => {
      if (!isEventPubliclyActive(ev, nowMs)) return false;
      if (!isEventWithinRadius(ev, userLocation, radiusKm)) return false;
      if (audienceFilter === 'all') return true;
      return ev.audienceType === audienceFilter;
    });
  }, [events, userLocation, radiusKm, audienceFilter, nowMs]);

  const todaysEvents = useMemo(() => {
    return radiusEvents.filter((ev) => !isFatehaEvent(ev) && isEventOnDate(ev, todayStr, nowMs));
  }, [radiusEvents, todayStr, nowMs]);

  const upcomingEvents = useMemo(() => {
    return radiusEvents.filter(
      (ev) => !isFatehaEvent(ev) && !isEventEnded(ev, nowMs) && !isEventOnDate(ev, todayStr, nowMs)
    );
  }, [radiusEvents, todayStr, nowMs]);

  const popularEvents = useMemo(() => {
    const upcomingIdSet = new Set(upcomingEvents.map((ev) => ev.id));
    return [...radiusEvents]
      .filter((ev) => !isFatehaEvent(ev) && !isEventEnded(ev, nowMs) && !upcomingIdSet.has(ev.id))
      .sort((a, b) => b.yesCount + b.totalResponses - (a.yesCount + a.totalResponses));
  }, [radiusEvents, upcomingEvents, nowMs]);

  const visiblePopularEvents = useMemo(() => {
    if (popularEvents.length < 3) return [];
    return popularEvents.slice(0, popularEvents.length >= 6 ? 6 : 3);
  }, [popularEvents]);

  const activeFateha = useMemo(() => {
    return events
      .filter(
        (ev) =>
          isEventPubliclyActive(ev, nowMs) &&
          isEventWithinRadius(ev, userLocation, radiusKm) &&
          isFatehaEvent(ev)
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
  }, [events, userLocation, radiusKm, nowMs]);

  const activeInteqal = useMemo(() => {
    return inteqalAnnouncements
      .filter((item) => isInteqalPubliclyActive(item))
      .sort((a, b) => {
        const urgentDiff = (b.isUrgent ? 1 : 0) - (a.isUrgent ? 1 : 0);
        if (urgentDiff !== 0) return urgentDiff;
        const aTime = resolveTimestampMs(a.createdAt) ?? resolveTimestampMs(a.updatedAt) ?? 0;
        const bTime = resolveTimestampMs(b.createdAt) ?? resolveTimestampMs(b.updatedAt) ?? 0;
        if (bTime !== aTime) return bTime - aTime;
        const dateCmp = (b.burialDate || '').localeCompare(a.burialDate || '');
        if (dateCmp !== 0) return dateCmp;
        return (b.id || '').localeCompare(a.id || '');
      });
  }, [inteqalAnnouncements]);

  const audienceOptions: Array<{ value: AudienceType; label: string }> = [
    { value: 'men', label: t.audience.men },
    { value: 'women', label: t.audience.women },
    { value: 'both', label: t.audience.both },
  ];

  const namazScheduleRows = useMemo(
    () => [
      { key: 'fajr', label: t.namaz.fajr, sublabel: '', time: formatTime12h(namazSchedule.slots.fajr.time24) },
      { key: 'dhuhr', label: 'Zuhr', sublabel: '', time: formatTime12h(namazSchedule.slots.dhuhr.time24) },
      { key: 'asr', label: t.namaz.asr, sublabel: 'Zuhr ke saath', time: formatTime12h(namazSchedule.slots.asr.time24) },
      { key: 'maghrib', label: t.namaz.maghrib, sublabel: '', time: formatTime12h(namazSchedule.slots.maghrib.time24) },
      { key: 'isha', label: t.namaz.isha, sublabel: '', time: formatTime12h(namazSchedule.slots.isha.time24) },
    ],
    [namazSchedule, t.namaz.asr, t.namaz.fajr, t.namaz.isha, t.namaz.maghrib]
  );

  const nextPrayerLabel = NEXT_PRAYER_DISPLAY[nextNamaz.key];
  const nextPrayerTimeLabel = formatTime12h(nextNamaz.slot.time24);
  const nextPrayerCountdown = formatCountdownMinutes(nextNamaz.diffMinutes);

  const communityBrandsTitle =
    lang === 'hi'
      ? 'कम्युनिटी ब्रांड्स'
      : lang === 'ur'
      ? 'کمیونٹی برانڈز'
      : 'Community Brands';

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Top Fold Group: Tighter rhythm so Inteqal & Events stay near the first screen */}
      <div className="space-y-2.5 sm:space-y-3.5">
        {/* 1. Home Banner (Mobile 1:1 square peek carousel, Desktop/Tablet horizontal; hidden if none) */}
        {activeBanners.length > 0 && (
          <PromoCarousel
            banners={activeBanners}
            lang={lang}
            onBannerClick={onBannerClick}
          />
        )}

        {/* 2. Next Shia (Ja'fari) Namaz Time Card */}
        <section
          aria-label="Namaz Timings"
          className="rounded-2xl border border-[#BD984B]/35 bg-[#FFFDF8] shadow-[0_2px_10px_-4px_rgba(7,91,69,0.08)] overflow-hidden"
        >
          <button
            type="button"
            onClick={() => setNamazExpanded((prev) => !prev)}
            aria-expanded={namazExpanded}
            className="w-full text-left px-3.5 py-2.5 sm:px-5 sm:py-3 cursor-pointer hover:bg-[#075B45]/[0.025] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#075B45]"
          >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Clock className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-[#BD984B] shrink-0" />
              <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
                <span className="text-sm sm:text-base font-bold text-[#075B45]">
                  Next: {nextPrayerLabel}
                </span>
                <span className="text-sm sm:text-base font-semibold text-[#263238]">
                  {nextPrayerTimeLabel}
                </span>
                <span className="text-xs sm:text-sm text-[#4E5B61]">
                  · {activeNamazCity} · {nextPrayerCountdown}
                </span>
              </div>
            </div>

            <span className="min-h-[32px] px-2 py-1 rounded-lg text-xs font-semibold text-[#075B45] inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
              <span>{namazExpanded ? 'Hide' : 'Timings'}</span>
              {namazExpanded ? (
                <ChevronUp className="w-3.5 h-3.5 text-[#BD984B]" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-[#BD984B]" />
              )}
            </span>
          </div>

          {namazExpanded && (
            <div className="mt-3 pt-3 border-t border-[#BD984B]/20 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-medium text-[#4E5B61]">
                <span>Shia (Ja&apos;fari) Namaz Timings · {activeNamazCity}</span>
                <span className="text-[#075B45] font-semibold">Zuhr &amp; Asr saath</span>
              </div>
              <div className="grid grid-cols-2 min-[460px]:grid-cols-3 sm:grid-cols-5 gap-2 tabular-nums">
                {namazScheduleRows.map((row) => {
                  const isNext = !nextNamaz.isTomorrow && row.key === nextNamaz.key;
                  return (
                    <div
                      key={row.key}
                      className={`min-w-0 rounded-xl px-2.5 py-2 border ${
                        isNext
                          ? 'bg-[#075B45]/[0.06] border-[#075B45]/30'
                          : 'bg-[#FAF7F0] border-[#BD984B]/20'
                      }`}
                    >
                      <div className="flex items-baseline justify-between gap-1">
                        <span
                          className={`text-[11px] font-medium truncate ${
                            isNext ? 'text-[#075B45] font-bold' : 'text-[#4E5B61]'
                          }`}
                        >
                          {row.label}
                        </span>
                      </div>
                      <div
                        className={`text-xs sm:text-sm font-semibold mt-0.5 ${
                          isNext ? 'text-[#075B45]' : 'text-[#263238]'
                        }`}
                      >
                        {row.time}
                      </div>
                      {row.sublabel && (
                        <div className="text-[10px] font-medium text-[#4E5B61] truncate mt-0.5">
                          ({row.sublabel})
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </button>
      </section>

      {/* 3. Category Chips (Horizontal Scroll) + 4. Compact Audience Filter */}
      <section aria-label={t.home.browseCategories} className="space-y-2.5">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {categories
            .filter((c) => c.isActive)
            .map((cat) => {
              const isMourningCat =
                cat.id === 'cat_intaqal' ||
                cat.id === 'cat_esal_e_sawab' ||
                cat.id === 'cat_fateha';
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onBrowseCategory(cat.id)}
                  className={`min-h-[40px] px-3.5 py-2 rounded-xl border text-[#263238] inline-flex items-center gap-2 text-xs sm:text-sm font-medium transition-colors shrink-0 cursor-pointer whitespace-nowrap ${
                    isMourningCat
                      ? 'bg-[#F8FAFC] border-slate-300 shadow-xs hover:border-[#1F2937] hover:bg-slate-100'
                      : 'bg-[#FFFDF8] border-[#BD984B]/35 shadow-[0_2px_8px_-4px_rgba(7,91,69,0.08)] hover:border-[#075B45] hover:bg-[#075B45]/[0.05]'
                  }`}
                >
                  <span
                    className={`w-6 h-6 rounded-lg flex items-center justify-center text-[#FAF7F0] shrink-0 border ${
                      isMourningCat ? 'border-slate-700' : 'border-[#BD984B]/30'
                    }`}
                    style={{
                      backgroundColor: isMourningCat ? '#1F2937' : cat.colorHex || '#075B45',
                    }}
                  >
                    <CategoryIcon iconName={cat.iconName} className="w-3.5 h-3.5" />
                  </span>
                  <span>{getCategoryLabel(cat, lang)}</span>
                </button>
              );
            })}
        </div>

        <div
          role="group"
          aria-label="Event Audience Filter"
          className="grid grid-cols-3 sm:inline-flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto flex-nowrap"
        >
          {audienceOptions.map((opt) => {
            const active = audienceFilter === opt.value;
            const iconColor = active ? 'text-[#BD984B]' : 'text-[#075B45]';
            return (
              <button
                key={opt.value}
                type="button"
                data-compact-icon="true"
                aria-pressed={active}
                onClick={() => onAudienceChange(active ? 'all' : opt.value)}
                className={`min-h-[36px] px-2.5 sm:px-4 py-1.5 rounded-full border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[#075B45] text-white border-[#075B45] shadow-xs'
                    : 'bg-[#FFFDF8] text-[#263238] border-[#BD984B]/40 hover:border-[#075B45]/50 hover:text-[#075B45]'
                }`}
              >
                {opt.value === 'men' && (
                  <ManBeardIcon className={`hidden min-[380px]:inline-block w-3.5 h-3.5 shrink-0 ${iconColor}`} />
                )}
                {opt.value === 'women' && (
                  <WomanHijabIcon className={`hidden min-[380px]:inline-block w-3.5 h-3.5 shrink-0 ${iconColor}`} />
                )}
                {opt.value === 'both' && (
                  <Users className={`hidden min-[380px]:inline-block w-3.5 h-3.5 shrink-0 ${iconColor}`} />
                )}
                <span className="whitespace-nowrap">{opt.label}</span>
              </button>
            );
          })}
        </div>
      </section>
      </div>

      {/* Conditional Inteqal Section (Uses unified PeekCarousel; main Inteqal list remains vertical in Explore) */}
      {activeInteqal.length > 0 && (
        <HomeInteqalCarousel
          items={activeInteqal}
          lang={lang}
          hijriMonthStarts={hijriMonthStarts}
          title={t.inteqal.sectionTitle}
          viewAllLabel={t.actions.viewAll}
          onViewAll={() => onBrowseCategory('cat_intaqal')}
          onSelect={(selected) => onSelectInteqal?.(selected)}
          currentUid={currentUid}
          onOpenContactRequest={onOpenContactRequest}
        />
      )}

      {/* Conditional Esal E Sawab Section (Uses unified PeekCarousel; main Esal E Sawab list remains vertical in Explore) */}
      {activeFateha.length > 0 && (
        <HomeFatehaCarousel
          events={activeFateha}
          categoryMap={categoryMap}
          lang={lang}
          hijriMonthStarts={hijriMonthStarts}
          getDistanceKm={(ev) => getDistanceToEventKm(ev, userLocation)}
          title={
            getCategoryLabel(categoryMap['cat_esal_e_sawab'] || categoryMap['cat_fateha'], lang) ||
            'Esal E Sawab'
          }
          viewAllLabel={t.actions.viewAll}
          onViewAll={() => onBrowseCategory('cat_esal_e_sawab')}
          onSelect={onSelectEvent}
          onSelectInteqalById={onSelectInteqalById}
          currentUid={currentUid}
          onOpenContactRequest={onOpenContactRequest}
        />
      )}

      {/* 6. Today's Events (Aaj ke Events — hidden when empty) */}
      {todaysEvents.length > 0 && (
        <PeekCarousel
          items={todaysEvents}
          title={t.home.todaysEvents}
          ariaLabel={t.home.todaysEvents}
          previousLabel={`Previous ${t.home.todaysEvents}`}
          nextLabel={`Next ${t.home.todaysEvents}`}
          cardWidth="86%"
          gap={12}
          showViewAll
          viewAllLabel={t.actions.viewAll}
          onViewAll={onViewAllEvents}
          renderItem={(ev, _idx, { trackRef, eagerImage, shouldSuppressClick }) => (
            <EventCard
              event={ev}
              category={categoryMap[ev.categoryId]}
              lang={lang}
              hijriMonthStarts={hijriMonthStarts}
              userRsvp={userAttendanceMap[ev.id]}
              distanceKm={getDistanceToEventKm(ev, userLocation)}
              onSelect={onSelectEvent}
              onSelectInteqalById={onSelectInteqalById}
              homeFatehaCard
              homeEventCard
              eagerImage={eagerImage}
              carouselTrackRef={trackRef}
              shouldSuppressClick={shouldSuppressClick}
              currentUid={currentUid}
              onOpenContactRequest={onOpenContactRequest}
            />
          )}
        />
      )}

      {/* 7. Upcoming Events (hidden when empty) */}
      {upcomingEvents.length > 0 && (
        <div id="home-upcoming-events" className="scroll-mt-20">
          <PeekCarousel
            items={upcomingEvents}
            title={`${t.home.upcomingEvents} — ${userLocation.label}`}
            ariaLabel={t.home.upcomingEvents}
            previousLabel={`Previous ${t.home.upcomingEvents}`}
            nextLabel={`Next ${t.home.upcomingEvents}`}
            cardWidth="86%"
            gap={12}
            showViewAll
            viewAllLabel={t.actions.viewAll}
            onViewAll={onViewAllEvents}
            renderItem={(ev, _idx, { trackRef, eagerImage, shouldSuppressClick }) => (
              <EventCard
                event={ev}
                category={categoryMap[ev.categoryId]}
                lang={lang}
                hijriMonthStarts={hijriMonthStarts}
                userRsvp={userAttendanceMap[ev.id]}
                distanceKm={getDistanceToEventKm(ev, userLocation)}
                onSelect={onSelectEvent}
                onSelectInteqalById={onSelectInteqalById}
                homeFatehaCard
                homeEventCard
                eagerImage={eagerImage}
                carouselTrackRef={trackRef}
                shouldSuppressClick={shouldSuppressClick}
                currentUid={currentUid}
                onOpenContactRequest={onOpenContactRequest}
              />
            )}
          />
        </div>
      )}

      {/* 8. Popular Community Gatherings */}
      {visiblePopularEvents.length >= 3 && (
        <PeekCarousel
          items={visiblePopularEvents}
          title={t.home.popularEvents}
          ariaLabel={t.home.popularEvents}
          previousLabel={`Previous ${t.home.popularEvents}`}
          nextLabel={`Next ${t.home.popularEvents}`}
          cardWidth="86%"
          gap={12}
          showViewAll
          viewAllLabel={t.actions.viewAll}
          onViewAll={onViewAllEvents}
          renderItem={(ev, _idx, { trackRef, eagerImage, shouldSuppressClick }) => (
            <EventCard
              event={ev}
              category={categoryMap[ev.categoryId]}
              lang={lang}
              hijriMonthStarts={hijriMonthStarts}
              userRsvp={userAttendanceMap[ev.id]}
              distanceKm={getDistanceToEventKm(ev, userLocation)}
              onSelect={onSelectEvent}
              onSelectInteqalById={onSelectInteqalById}
              homeFatehaCard
              homeEventCard
              eagerImage={eagerImage}
              carouselTrackRef={trackRef}
              shouldSuppressClick={shouldSuppressClick}
              currentUid={currentUid}
              onOpenContactRequest={onOpenContactRequest}
            />
          )}
        />
      )}

      {/* 9. Community Brands */}
      {communityBrands.length > 0 && (
        <PeekCarousel
          items={communityBrands}
          title={communityBrandsTitle}
          ariaLabel={communityBrandsTitle}
          previousLabel="Previous community brand"
          nextLabel="Next community brand"
          cardWidth="86%"
          gap={12}
          showViewAll
          viewAllLabel={t.actions.viewAll}
          onViewAll={() => setShowAllBrandsModal(true)}
          renderItem={(brand, _idx, { shouldSuppressClick }) => (
            <article
              role="button"
              tabIndex={0}
              onClick={() => {
                if (shouldSuppressClick()) return;
                setSelectedBrand(brand);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedBrand(brand);
                }
              }}
              className="group w-full h-full bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_10px_-4px_rgba(7,91,69,0.08)] hover:border-[#075B45]/55 hover:shadow-[0_6px_18px_-6px_rgba(7,91,69,0.14)] p-4 sm:p-5 flex flex-col justify-between gap-3 cursor-pointer transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45]"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="w-10 h-10 rounded-xl bg-[#075B45]/10 border border-[#BD984B]/35 text-[#075B45] flex items-center justify-center shrink-0">
                    <Store className="w-5 h-5" />
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-[#FAF7F0] border border-[#BD984B]/40 text-[11px] font-semibold text-[#755718] shrink-0">
                    {brand.badgeLabel}
                  </span>
                </div>

                <div className="space-y-1">
                  <h3 className="text-base font-bold text-[#263238] group-hover:text-[#075B45] leading-snug line-clamp-2 transition-colors">
                    {brand.name}
                  </h3>
                  <div className="text-xs font-semibold text-[#075B45] truncate">
                    {brand.category}
                  </div>
                  {brand.subtitle && (
                    <p className="text-xs text-[#4E5B61] line-clamp-2 leading-relaxed">
                      {brand.subtitle}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-2.5 border-t border-[#BD984B]/20 flex items-center justify-between gap-2 text-xs text-[#4E5B61]">
                <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                  <MapPin className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                  <span className="truncate">
                    {[brand.city, brand.country].filter(Boolean).join(', ')}
                  </span>
                </span>
                <span className="font-semibold text-[#075B45] shrink-0 inline-flex items-center gap-1">
                  <span>Details</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </div>
            </article>
          )}
        />
      )}

      {/* Selected Community Brand Detail Modal */}
      {selectedBrand && (
        <div
          className="fixed inset-0 z-50 bg-[#043D2E]/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setSelectedBrand(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="community-brand-detail-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-[#FFFDF8] rounded-t-3xl sm:rounded-3xl border border-[#BD984B]/45 shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-11 h-11 rounded-2xl bg-[#075B45]/10 border border-[#BD984B]/40 text-[#075B45] flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <h3
                    id="community-brand-detail-title"
                    className="text-base sm:text-lg font-bold text-[#075B45] leading-snug break-words"
                  >
                    {selectedBrand.name}
                  </h3>
                  <div className="text-xs font-semibold text-[#755718]">
                    {selectedBrand.category} · {selectedBrand.badgeLabel}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBrand(null)}
                aria-label={t.actions.close}
                className="w-9 h-9 rounded-full hover:bg-[#F2ECE0] text-[#4E5B61] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selectedBrand.subtitle && (
              <p className="text-sm text-[#263238] leading-relaxed">{selectedBrand.subtitle}</p>
            )}

            <div className="space-y-2 text-xs sm:text-sm text-[#4E5B61] pt-1 border-t border-[#BD984B]/20">
              <div className="flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#BD984B] shrink-0 mt-0.5" />
                <span>
                  {[selectedBrand.address, selectedBrand.city, selectedBrand.country]
                    .filter(Boolean)
                    .join(', ')}
                </span>
              </div>
              {selectedBrand.contactNumber && (
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#BD984B] shrink-0" />
                  <span className="tabular-nums font-medium text-[#263238]">
                    {selectedBrand.contactNumber}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              {selectedBrand.websiteUrl && (
                <a
                  href={selectedBrand.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#075B45] hover:bg-[#054635] text-[#FAF7F0] text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
                >
                  <span>Visit Website</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              )}
              <button
                type="button"
                onClick={() => setSelectedBrand(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-sm font-semibold text-[#263238] hover:bg-[#F2ECE0] cursor-pointer"
              >
                {t.actions.close}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* View All Community Brands Modal */}
      {showAllBrandsModal && (
        <div
          className="fixed inset-0 z-50 bg-[#043D2E]/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setShowAllBrandsModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="all-community-brands-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-2xl max-h-[85vh] bg-[#FFFDF8] rounded-t-3xl sm:rounded-3xl border border-[#BD984B]/45 shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-5 py-4 border-b border-[#BD984B]/25 bg-[#FAF7F0] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Store className="w-5 h-5 text-[#075B45] shrink-0" />
                <h3
                  id="all-community-brands-title"
                  className="text-base sm:text-lg font-bold text-[#075B45] truncate"
                >
                  {communityBrandsTitle} ({communityBrands.length})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAllBrandsModal(false)}
                aria-label={t.actions.close}
                className="w-9 h-9 rounded-full hover:bg-[#F2ECE0] text-[#4E5B61] flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {communityBrands.map((brand) => (
                <button
                  key={brand.id}
                  type="button"
                  onClick={() => {
                    setShowAllBrandsModal(false);
                    setSelectedBrand(brand);
                  }}
                  className="text-left p-4 rounded-2xl border border-[#BD984B]/35 bg-[#FAF7F0] hover:bg-[#FFFDF8] hover:border-[#075B45] transition-colors space-y-1.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#075B45] truncate">
                      {brand.category}
                    </span>
                    <span className="text-[11px] font-semibold text-[#755718] shrink-0">
                      {brand.badgeLabel}
                    </span>
                  </div>
                  <div className="text-sm font-bold text-[#263238] leading-snug">
                    {brand.name}
                  </div>
                  <div className="text-xs text-[#4E5B61] flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                    <span className="truncate">
                      {[brand.city, brand.country].filter(Boolean).join(', ')}
                    </span>
                  </div>
                </button>
              ))}
            </div>

            {onOpenBusinessAd && (
              <div className="px-5 py-3.5 border-t border-[#BD984B]/25 bg-[#FAF7F0] flex items-center justify-between gap-3">
                <span className="text-xs text-[#4E5B61]">{t.ads.title}</span>
                <button
                  type="button"
                  onClick={() => {
                    setShowAllBrandsModal(false);
                    onOpenBusinessAd();
                  }}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#075B45] hover:bg-[#054635] text-[#FAF7F0] text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
                >
                  Promote Business
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

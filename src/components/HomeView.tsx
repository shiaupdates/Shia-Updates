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
import {
  isBannerLiveOnHome,
  resolveBannerBrandName,
  resolveBannerTagline,
  sanitizeHttpsPromotionUrl,
} from '../utils/promotionHelpers';
import { isInteqalPubliclyActive, resolveTimestampMs } from '../utils/inteqalExpiry';
import { isFatehaEvent } from '../utils/eventSearch';
import { computeShiaNamazSchedule, getNextUpcomingNamaz } from '../utils/namazTimes';
import { CategoryIcon, ManBeardIcon, WomanHijabIcon } from './CategoryIcon';
import type { ContactRequestTarget } from './ContactRequestModal';
import { EventCard, HomeFatehaCarousel } from './EventCard';
import { DesktopHomeView } from './DesktopHomeView';
import { PeekCarousel } from './PeekCarousel';
import { HomeInteqalCarousel } from './InteqalViews';
import { PromoCarousel } from './PromoCarousel';
import { Button, Card, Heading, Icon, Text } from './ui';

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
  locatingGps = false,
  onUseCurrentGps,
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
      .filter((b) => isBannerLiveOnHome(b, selectedCity, todayStr))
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
      if (!isBannerLiveOnHome(b, selectedCity, todayStr) || b.type !== 'sponsored') continue;
      const displayName = resolveBannerBrandName(b);
      const key = displayName.toLowerCase();
      if (!key || seenNames.has(key)) continue;
      seenNames.add(key);
      list.push({
        id: `banner_brand_${b.id}`,
        name: displayName,
        category: t.home.sponsored,
        city: b.city,
        websiteUrl: sanitizeHttpsPromotionUrl(b.linkUrl) || undefined,
        subtitle: resolveBannerTagline(b) || undefined,
        badgeLabel: t.home.sponsored,
      });
    }

    return list;
  }, [businesses, banners, selectedCity, todayStr, t.home.sponsored]);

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

  const nearbyEvents = useMemo(() => {
    return [...radiusEvents]
      .filter((ev) => !isFatehaEvent(ev) && !isEventEnded(ev, nowMs))
      .sort((a, b) => {
        const distA = getDistanceToEventKm(a, userLocation);
        const distB = getDistanceToEventKm(b, userLocation);
        const safeA = distA !== null && Number.isFinite(distA) ? distA : Number.POSITIVE_INFINITY;
        const safeB = distB !== null && Number.isFinite(distB) ? distB : Number.POSITIVE_INFINITY;
        return safeA - safeB;
      });
  }, [radiusEvents, userLocation, nowMs]);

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
      { key: 'asr', label: t.namaz.asr, sublabel: t.commonMisc.togetherWithZuhr, time: formatTime12h(namazSchedule.slots.asr.time24) },
      { key: 'maghrib', label: t.namaz.maghrib, sublabel: '', time: formatTime12h(namazSchedule.slots.maghrib.time24) },
      { key: 'isha', label: t.namaz.isha, sublabel: '', time: formatTime12h(namazSchedule.slots.isha.time24) },
    ],
    [namazSchedule, t.commonMisc.togetherWithZuhr, t.namaz.asr, t.namaz.fajr, t.namaz.isha, t.namaz.maghrib]
  );

  const nextPrayerLabel = NEXT_PRAYER_DISPLAY[nextNamaz.key];
  const nextPrayerTimeLabel = formatTime12h(nextNamaz.slot.time24);
  const nextPrayerCountdown = formatCountdownMinutes(nextNamaz.diffMinutes);

  const communityBrandsTitle = t.commonMisc.communityBrands;

  return (
    <>
      <div className="hidden lg:block">
        <DesktopHomeView
          lang={lang}
          activeBanners={activeBanners}
          activeNamazCity={activeNamazCity}
          namazScheduleRows={namazScheduleRows}
          nextPrayerKey={nextNamaz.key}
          nextPrayerIsTomorrow={nextNamaz.isTomorrow}
          nextPrayerLabel={nextPrayerLabel}
          nextPrayerTimeLabel={nextPrayerTimeLabel}
          nextPrayerCountdown={nextPrayerCountdown}
          categories={categories}
          categoryMap={categoryMap}
          activeInteqal={activeInteqal}
          activeFateha={activeFateha}
          todaysEvents={todaysEvents}
          upcomingEvents={upcomingEvents}
          nearbyEvents={nearbyEvents}
          communityBrands={communityBrands}
          hijriMonthStarts={hijriMonthStarts}
          userLocation={userLocation}
          radiusKm={radiusKm}
          locatingGps={locatingGps}
          onUseCurrentGps={onUseCurrentGps}
          audienceFilter={audienceFilter}
          userAttendanceMap={userAttendanceMap}
          currentUid={currentUid}
          onOpenContactRequest={onOpenContactRequest}
          onAudienceChange={onAudienceChange}
          onSelectEvent={onSelectEvent}
          onSelectInteqal={onSelectInteqal}
          onSelectInteqalById={onSelectInteqalById}
          onBannerClick={onBannerClick}
          onBrowseCategory={onBrowseCategory}
          onViewAllEvents={onViewAllEvents}
          onSelectBrand={setSelectedBrand}
          onViewAllBrands={() => setShowAllBrandsModal(true)}
          onOpenBusinessAd={onOpenBusinessAd}
        />
      </div>

      <div className="lg:hidden ds-stack-sections">
      {/* Top Fold Group */}
      <div className="ds-stack-cards">
        {/* 1. Home Banner (Mobile 1:1 square peek carousel, Desktop/Tablet horizontal; hidden if none) */}
        {activeBanners.length > 0 && (
          <PromoCarousel
            banners={activeBanners}
            lang={lang}
            onBannerClick={onBannerClick}
          />
        )}

        {/* 2. Next Shia (Ja'fari) Namaz Time Card */}
        <Card as="section" noPadding aria-label="Namaz Timings" className="overflow-hidden">
          <button
            type="button"
            onClick={() => setNamazExpanded((prev) => !prev)}
            aria-expanded={namazExpanded}
            className="w-full text-left ds-card-pad cursor-pointer hover:bg-primary/5 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary min-h-12"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Icon icon={Clock} size="md" className="text-primary" />
                <div className="min-w-0 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 tabular-nums">
                  <Text variant="value" as="span" className="text-primary">
                    Next: {nextPrayerLabel}
                  </Text>
                  <Text variant="value" as="span" className="text-text-primary">
                    {nextPrayerTimeLabel}
                  </Text>
                  <Text variant="caption" as="span" className="text-text-secondary">
                    · {activeNamazCity} · {nextPrayerCountdown}
                  </Text>
                </div>
              </div>

              <span className="min-h-10 px-2 py-1 rounded-lg ds-caption font-semibold text-primary inline-flex items-center gap-1 shrink-0 whitespace-nowrap">
                <span>{namazExpanded ? 'Hide' : 'Timings'}</span>
                <Icon icon={namazExpanded ? ChevronUp : ChevronDown} size="sm" />
              </span>
            </div>

            {namazExpanded && (
              <div className="mt-3 pt-3 border-t border-border space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Text variant="caption" as="span">
                    Shia (Ja&apos;fari) Namaz Timings · {activeNamazCity}
                  </Text>
                  <Text variant="caption" as="span" className="text-primary font-semibold">
                    {t.commonMisc.zuhrAndAsrCombined}
                  </Text>
                </div>
                <div className="grid grid-cols-2 min-[460px]:grid-cols-3 sm:grid-cols-5 gap-2 tabular-nums">
                  {namazScheduleRows.map((row) => {
                    const isNext = !nextNamaz.isTomorrow && row.key === nextNamaz.key;
                    return (
                      <div
                        key={row.key}
                        className={`min-w-0 rounded-xl px-2.5 py-2 border ${
                          isNext
                            ? 'bg-primary/5 border-primary/30'
                            : 'bg-bg border-border'
                        }`}
                      >
                        <Text
                          variant="caption"
                          className={`truncate ${
                            isNext ? 'text-primary font-semibold' : 'text-text-secondary'
                          }`}
                        >
                          {row.label}
                        </Text>
                        <Text
                          variant="value"
                          className={`mt-0.5 ${isNext ? 'text-primary' : 'text-text-primary'}`}
                        >
                          {row.time}
                        </Text>
                        {row.sublabel && (
                          <Text variant="caption" className="truncate mt-0.5">
                            ({row.sublabel})
                          </Text>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </button>
        </Card>

        {/* 3. Category Chips (Horizontal Scroll) + 4. Compact Audience Filter */}
        <section aria-label={t.home.browseCategories} className="ds-stack-title">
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
                    className={`min-h-12 px-3.5 py-2 rounded-xl border text-text-primary inline-flex items-center gap-2 ds-label font-medium transition-colors shrink-0 cursor-pointer whitespace-nowrap ${
                      isMourningCat
                        ? 'bg-mourning-tint border-mourning-border hover:border-mourning text-mourning'
                        : 'bg-surface border-border shadow-xs hover:border-primary hover:bg-primary/5'
                    }`}
                  >
                    <span
                      className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                        isMourningCat
                          ? 'bg-mourning text-white'
                          : 'bg-primary text-white'
                      }`}
                    >
                      <CategoryIcon iconName={cat.iconName} className="ds-icon-sm" />
                    </span>
                    <span>{getCategoryLabel(cat, lang)}</span>
                  </button>
                );
              })}
          </div>

          <div
            role="group"
            aria-label="Event Audience Filter"
            className="grid grid-cols-3 sm:inline-flex items-center gap-2 w-full sm:w-auto flex-nowrap"
          >
            {audienceOptions.map((opt) => {
              const active = audienceFilter === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  data-compact-icon="true"
                  aria-pressed={active}
                  onClick={() => onAudienceChange(active ? 'all' : opt.value)}
                  className={`min-h-12 px-3 sm:px-4 py-2 rounded-xl border ds-label font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-primary text-white border-primary shadow-xs'
                      : 'bg-surface text-text-primary border-border hover:border-primary hover:text-primary'
                  }`}
                >
                  {opt.value === 'men' && (
                    <ManBeardIcon className="hidden min-[380px]:inline-block ds-icon-sm shrink-0" />
                  )}
                  {opt.value === 'women' && (
                    <WomanHijabIcon className="hidden min-[380px]:inline-block ds-icon-sm shrink-0" />
                  )}
                  {opt.value === 'both' && (
                    <Icon icon={Users} size="sm" className="hidden min-[380px]:inline-flex" />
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
            title={t.home.upcomingEvents}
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
              className="group w-full bg-surface rounded-2xl border border-border shadow-xs hover:border-primary/55 hover:shadow-md ds-card-pad flex flex-col gap-2 cursor-pointer transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <div className="flex flex-col gap-1.5">
                <div className="flex items-start justify-between gap-2">
                  <Icon icon={Store} box boxTone="primary" />
                  <span className="px-2 py-0.5 rounded-lg bg-bg border border-border ds-caption font-semibold text-accent-ink shrink-0">
                    {brand.badgeLabel}
                  </span>
                </div>

                <div className="flex flex-col gap-0.5">
                  <Heading level={3} className="group-hover:text-primary line-clamp-2 transition-colors">
                    {brand.name}
                  </Heading>
                  <Text variant="caption" className="font-semibold text-primary truncate">
                    {brand.category}
                  </Text>
                  {brand.subtitle && (
                    <Text variant="label" className="text-text-secondary line-clamp-2">
                      {brand.subtitle}
                    </Text>
                  )}
                </div>
              </div>

              <div className="pt-2 border-t border-border flex items-center justify-between gap-2 text-text-secondary">
                <span className="inline-flex items-center gap-1.5 min-w-0 truncate">
                  <Icon icon={MapPin} size="sm" />
                  <Text variant="caption" as="span" className="truncate">
                    {[brand.city, brand.country].filter(Boolean).join(', ')}
                  </Text>
                </span>
                <span className="ds-caption font-semibold text-primary shrink-0 inline-flex items-center gap-1">
                  <span>Details</span>
                  <Icon icon={ArrowRight} size="sm" />
                </span>
              </div>
            </article>
          )}
        />
      )}
      </div>

      {/* Selected Community Brand Detail Modal */}
      {selectedBrand && (
        <div
          className="fixed inset-0 z-50 bg-primary-deep/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setSelectedBrand(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="community-brand-detail-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-surface rounded-t-3xl sm:rounded-2xl border border-border-strong shadow-2xl p-4 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Icon icon={Building2} box boxTone="primary" />
                <div className="min-w-0">
                  <Heading level={2} id="community-brand-detail-title" tone="primary" className="break-words">
                    {selectedBrand.name}
                  </Heading>
                  <Text variant="caption" className="font-semibold text-accent-ink">
                    {selectedBrand.category} · {selectedBrand.badgeLabel}
                  </Text>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBrand(null)}
                aria-label={t.actions.close}
                className="w-12 h-12 rounded-full hover:bg-surface-subtle text-text-secondary flex items-center justify-center cursor-pointer shrink-0"
              >
                <Icon icon={X} size="lg" />
              </button>
            </div>

            {selectedBrand.subtitle && (
              <Text variant="body">{selectedBrand.subtitle}</Text>
            )}

            <div className="space-y-2.5 text-text-secondary pt-2 border-t border-border">
              <div className="flex items-start gap-2">
                <Icon icon={MapPin} size="md" className="mt-0.5" />
                <Text variant="label" as="span">
                  {[selectedBrand.address, selectedBrand.city, selectedBrand.country]
                    .filter(Boolean)
                    .join(', ')}
                </Text>
              </div>
              {selectedBrand.contactNumber && (
                <div className="flex items-center gap-2">
                  <Icon icon={Phone} size="md" />
                  <Text variant="value" as="span" className="tabular-nums text-text-primary">
                    {selectedBrand.contactNumber}
                  </Text>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
              {selectedBrand.websiteUrl && (
                <a
                  href={selectedBrand.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-12 px-4 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white ds-btn-text inline-flex items-center gap-2 transition-colors"
                >
                  <span>{t.commonMisc.visitWebsite}</span>
                  <Icon icon={ExternalLink} size="md" />
                </a>
              )}
              <Button variant="secondary" onClick={() => setSelectedBrand(null)}>
                {t.actions.close}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* View All Community Brands Modal */}
      {showAllBrandsModal && (
        <div
          className="fixed inset-0 z-50 bg-primary-deep/55 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setShowAllBrandsModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="all-community-brands-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-2xl max-h-[85vh] bg-surface rounded-t-3xl sm:rounded-2xl border border-border-strong shadow-2xl flex flex-col overflow-hidden"
          >
            <div className="px-4 py-3 border-b border-border bg-bg flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0 text-primary">
                <Icon icon={Store} size="lg" />
                <Heading level={2} id="all-community-brands-title" tone="primary" className="truncate">
                  {communityBrandsTitle} ({communityBrands.length})
                </Heading>
              </div>
              <button
                type="button"
                onClick={() => setShowAllBrandsModal(false)}
                aria-label={t.actions.close}
                className="w-12 h-12 rounded-full hover:bg-surface-subtle text-text-secondary flex items-center justify-center cursor-pointer shrink-0"
              >
                <Icon icon={X} size="lg" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3">
              {communityBrands.map((brand) => (
                <button
                  key={brand.id}
                  type="button"
                  onClick={() => {
                    setShowAllBrandsModal(false);
                    setSelectedBrand(brand);
                  }}
                  className="text-left p-4 rounded-2xl border border-border bg-bg hover:bg-surface hover:border-primary transition-colors space-y-1.5 cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <Text variant="caption" as="span" className="font-semibold text-primary truncate">
                      {brand.category}
                    </Text>
                    <Text variant="caption" as="span" className="font-semibold text-accent-ink shrink-0">
                      {brand.badgeLabel}
                    </Text>
                  </div>
                  <Heading level={3}>{brand.name}</Heading>
                  <div className="flex items-center gap-2 text-text-secondary">
                    <Icon icon={MapPin} size="sm" />
                    <Text variant="caption" as="span" className="truncate">
                      {[brand.city, brand.country].filter(Boolean).join(', ')}
                    </Text>
                  </div>
                </button>
              ))}
            </div>

            {onOpenBusinessAd && (
              <div className="px-4 py-3 border-t border-border bg-bg flex items-center justify-between gap-3">
                <Text variant="caption" as="span">{t.ads.title}</Text>
                <Button
                  variant="primary"
                  onClick={() => {
                    setShowAllBrandsModal(false);
                    onOpenBusinessAd();
                  }}
                >
                  Promote Business
                </Button>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}

import {
  ArrowRight,
  Clock,
  LocateFixed,
  Loader2,
  MapPin,
  Store,
  Users,
} from 'lucide-react';
import type {
  AttendanceStatus,
  AudienceFilter,
  AudienceType,
  CommunityEvent,
  EventCategory,
  HijriMonthStartRecord,
  InteqalAnnouncement,
  LanguageCode,
  PromotionalBanner,
  UserGeoLocation,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { getCategoryLabel, getDistanceToEventKm } from '../utils/formatters';
import { CategoryIcon, ManBeardIcon, WomanHijabIcon } from './CategoryIcon';
import type { ContactRequestTarget } from './ContactRequestModal';
import { DesktopAdSlider } from './DesktopAdSlider';
import { EventCard } from './EventCard';
import { HomeInteqalCard } from './InteqalViews';
import { Heading, Icon, Text } from './ui';

export interface DesktopCommunityBrandItem {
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

interface NamazSlotRow {
  key: string;
  label: string;
  sublabel: string;
  time: string;
}

interface DesktopHomeViewProps {
  lang: LanguageCode;
  activeBanners: PromotionalBanner[];
  activeNamazCity: string;
  namazScheduleRows: NamazSlotRow[];
  nextPrayerKey: 'fajr' | 'dhuhr' | 'maghrib' | 'isha';
  nextPrayerIsTomorrow: boolean;
  nextPrayerLabel: string;
  nextPrayerTimeLabel: string;
  nextPrayerCountdown: string;
  categories: EventCategory[];
  categoryMap: Record<string, EventCategory>;
  activeInteqal: InteqalAnnouncement[];
  activeFateha: CommunityEvent[];
  todaysEvents: CommunityEvent[];
  upcomingEvents: CommunityEvent[];
  nearbyEvents: CommunityEvent[];
  communityBrands: DesktopCommunityBrandItem[];
  hijriMonthStarts: HijriMonthStartRecord[];
  userLocation: UserGeoLocation;
  radiusKm: number;
  locatingGps?: boolean;
  onUseCurrentGps?: () => void;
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
  onSelectBrand: (brand: DesktopCommunityBrandItem) => void;
  onViewAllBrands: () => void;
  onOpenBusinessAd?: () => void;
}

function SectionHeading({
  title,
  subtitle,
  actionLabel,
  onAction,
  tone = 'primary',
  rightSlot,
}: {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  tone?: 'primary' | 'mourning';
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-4 pb-3 border-b border-border/75">
      <div className="min-w-0 space-y-0.5">
        <div className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className={`w-1.5 h-6 rounded-full shrink-0 ${
              tone === 'mourning' ? 'bg-mourning' : 'bg-accent'
            }`}
          />
          <h2
            className={`font-heading text-2xl font-bold tracking-tight truncate ${
              tone === 'mourning' ? 'text-mourning' : 'text-primary'
            }`}
          >
            {title}
          </h2>
        </div>
        {subtitle && (
          <p className="text-sm text-text-secondary pl-4 truncate">{subtitle}</p>
        )}
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {rightSlot}
        {actionLabel && onAction && (
          <button
            type="button"
            onClick={onAction}
            className={`h-9 px-3 rounded-lg text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              tone === 'mourning'
                ? 'text-mourning hover:bg-mourning/8'
                : 'text-primary hover:bg-primary/8'
            }`}
          >
            <span>{actionLabel}</span>
            <Icon icon={ArrowRight} size="sm" />
          </button>
        )}
      </div>
    </div>
  );
}

export function DesktopHomeView({
  lang,
  activeBanners,
  activeNamazCity,
  namazScheduleRows,
  nextPrayerKey,
  nextPrayerIsTomorrow,
  nextPrayerLabel,
  nextPrayerTimeLabel,
  nextPrayerCountdown,
  categories,
  categoryMap,
  activeInteqal,
  activeFateha,
  todaysEvents,
  upcomingEvents,
  nearbyEvents,
  communityBrands,
  hijriMonthStarts,
  userLocation,
  radiusKm,
  locatingGps = false,
  onUseCurrentGps,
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
  onSelectBrand,
  onViewAllBrands,
  onOpenBusinessAd,
}: DesktopHomeViewProps) {
  const t = TRANSLATIONS[lang];
  const hasBanners = activeBanners.length > 0;
  const activeCategories = categories.filter((c) => c.isActive);

  const audienceOptions: Array<{ value: AudienceType; label: string }> = [
    { value: 'men', label: t.audience.men },
    { value: 'women', label: t.audience.women },
    { value: 'both', label: t.audience.both },
  ];

  const visibleUpcoming = upcomingEvents.slice(0, 6);
  const visibleToday = todaysEvents.slice(0, 6);
  const visibleNearby = nearbyEvents.slice(0, 3);
  const visibleInteqal = activeInteqal.slice(0, 6);
  const visibleFateha = activeFateha.slice(0, 6);
  const visibleBrands = communityBrands.slice(0, 4);

  const renderAudienceToggle = () => (
    <div
      role="group"
      aria-label="Event Audience Filter"
      className="inline-flex items-center p-1 rounded-xl bg-surface border border-border gap-1"
    >
      {audienceOptions.map((opt) => {
        const active = audienceFilter === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onAudienceChange(active ? 'all' : opt.value)}
            className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
              active
                ? 'bg-primary text-white shadow-xs'
                : 'text-text-secondary hover:text-primary hover:bg-surface-subtle'
            }`}
          >
            {opt.value === 'men' && <ManBeardIcon className="w-3.5 h-3.5 shrink-0" />}
            {opt.value === 'women' && <WomanHijabIcon className="w-3.5 h-3.5 shrink-0" />}
            {opt.value === 'both' && <Icon icon={Users} size="sm" />}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-10 pt-1">
      {/* 1. Hero Row: Featured Advertisement Slider + 2. Prayer Times Widget */}
      <div
        className={`grid gap-6 items-stretch ${
          hasBanners ? 'grid-cols-12' : 'grid-cols-1'
        }`}
      >
        {hasBanners && (
          <div className="col-span-8 min-w-0">
            <DesktopAdSlider
              banners={activeBanners}
              lang={lang}
              onBannerClick={onBannerClick}
            />
          </div>
        )}

        <aside
          id="desktop-prayer-section"
          aria-label="Prayer Times"
          className={`scroll-mt-24 min-w-0 bg-surface rounded-3xl border border-accent/40 shadow-[0_8px_28px_-14px_rgba(7,91,69,0.2)] overflow-hidden flex flex-col ${
            hasBanners ? 'col-span-4' : 'col-span-12'
          }`}
        >
          <div className="bg-primary text-white px-5 py-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-accent">
                <Icon icon={Clock} size="sm" />
                <span>Next Prayer</span>
              </div>
              <div className="mt-1 flex items-baseline gap-2.5 tabular-nums">
                <span className="font-heading text-2xl font-bold leading-none">
                  {nextPrayerLabel}
                </span>
                <span className="text-lg font-semibold text-white/95 leading-none">
                  {nextPrayerTimeLabel}
                </span>
              </div>
            </div>
            <div className="text-right shrink-0 space-y-0.5">
              <div className="text-xs font-semibold text-accent tabular-nums">
                {nextPrayerCountdown}
              </div>
              <div className="inline-flex items-center gap-1 text-xs text-white/80">
                <Icon icon={MapPin} size="sm" />
                <span className="max-w-[110px] truncate">{activeNamazCity}</span>
              </div>
            </div>
          </div>

          <div className="p-4 flex-1 flex flex-col justify-between gap-3">
            <div
              className={
                hasBanners
                  ? 'divide-y divide-border/75'
                  : 'grid grid-cols-5 gap-3 tabular-nums'
              }
            >
              {namazScheduleRows.map((row) => {
                const isNext = !nextPrayerIsTomorrow && row.key === nextPrayerKey;
                if (!hasBanners) {
                  return (
                    <div
                      key={row.key}
                      className={`rounded-2xl px-3 py-3 border transition-colors ${
                        isNext
                          ? 'bg-primary/6 border-primary/35'
                          : 'bg-bg border-border/75'
                      }`}
                    >
                      <div
                        className={`text-xs font-semibold truncate ${
                          isNext ? 'text-primary' : 'text-text-secondary'
                        }`}
                      >
                        {row.label}
                      </div>
                      <div
                        className={`text-lg font-bold tabular-nums mt-1 ${
                          isNext ? 'text-primary' : 'text-text-primary'
                        }`}
                      >
                        {row.time}
                      </div>
                      {row.sublabel && (
                        <div className="text-[11px] text-text-secondary truncate mt-0.5">
                          {row.sublabel}
                        </div>
                      )}
                    </div>
                  );
                }
                return (
                  <div
                    key={row.key}
                    className={`flex items-center justify-between gap-3 py-2.5 px-2.5 rounded-xl transition-colors ${
                      isNext ? 'bg-primary/8' : ''
                    }`}
                  >
                    <div className="min-w-0 flex items-baseline gap-1.5">
                      <span
                        className={`text-sm ${
                          isNext
                            ? 'font-bold text-primary'
                            : 'font-medium text-text-primary'
                        }`}
                      >
                        {row.label}
                      </span>
                      {row.sublabel && (
                        <span className="text-[11px] text-text-secondary truncate">
                          ({row.sublabel})
                        </span>
                      )}
                    </div>
                    <span
                      className={`text-sm tabular-nums shrink-0 ${
                        isNext
                          ? 'font-bold text-primary'
                          : 'font-semibold text-text-primary'
                      }`}
                    >
                      {row.time}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className="pt-2 border-t border-border/60 flex items-center justify-between gap-2 text-[11px] text-text-secondary">
              <span>Ja&apos;fari (Shia) Method</span>
              <span className="text-primary font-semibold truncate">
                {t.commonMisc.zuhrAndAsrCombined}
              </span>
            </div>
          </div>
        </aside>
      </div>

      {/* 3. Event Categories */}
      {activeCategories.length > 0 && (
        <section aria-label={t.home.browseCategories} className="space-y-4">
          <SectionHeading
            title={t.home.browseCategories}
            actionLabel={t.actions.viewAll}
            onAction={onViewAllEvents}
          />
          <div className="grid grid-cols-4 xl:grid-cols-6 gap-3.5">
            {activeCategories.map((cat) => {
              const isMourningCat =
                cat.id === 'cat_intaqal' ||
                cat.id === 'cat_esal_e_sawab' ||
                cat.id === 'cat_fateha';
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onBrowseCategory(cat.id)}
                  className={`group rounded-2xl border p-4 text-left flex items-center gap-3 cursor-pointer transition-all hover:shadow-md ${
                    isMourningCat
                      ? 'bg-mourning-tint border-mourning-border hover:border-mourning text-mourning'
                      : 'bg-surface border-border hover:border-primary/55 hover:bg-primary/3 text-text-primary'
                  }`}
                >
                  <span
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 transition-transform group-hover:scale-105 ${
                      isMourningCat
                        ? 'bg-mourning text-white'
                        : 'bg-primary text-white'
                    }`}
                  >
                    <CategoryIcon iconName={cat.iconName} className="w-5 h-5" />
                  </span>
                  <span className="font-heading text-[15px] font-semibold leading-tight line-clamp-2">
                    {getCategoryLabel(cat, lang)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* 4. Inteqal Announcements (Sober, respectful presentation) */}
      {visibleInteqal.length > 0 && (
        <section
          aria-label={t.inteqal.sectionTitle}
          className="rounded-3xl bg-mourning-tint/65 border border-mourning-border p-6 xl:p-7 space-y-5"
        >
          <SectionHeading
            title={t.inteqal.sectionTitle}
            subtitle="Community condolence notices and burial updates"
            actionLabel={t.actions.viewAll}
            onAction={() => onBrowseCategory('cat_intaqal')}
            tone="mourning"
          />
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-4 items-start">
            {visibleInteqal.map((item) => (
              <HomeInteqalCard
                key={item.id}
                item={item}
                lang={lang}
                hijriMonthStarts={hijriMonthStarts}
                onSelect={(selected) => onSelectInteqal?.(selected)}
                currentUid={currentUid}
                onOpenContactRequest={onOpenContactRequest}
              />
            ))}
          </div>
        </section>
      )}

      {/* Esal E Sawab (shown when live notices exist) */}
      {visibleFateha.length > 0 && (
        <section
          aria-label={
            getCategoryLabel(
              categoryMap['cat_esal_e_sawab'] || categoryMap['cat_fateha'],
              lang
            ) || 'Esal E Sawab'
          }
          className="space-y-4"
        >
          <SectionHeading
            title={
              getCategoryLabel(
                categoryMap['cat_esal_e_sawab'] || categoryMap['cat_fateha'],
                lang
              ) || 'Esal E Sawab'
            }
            actionLabel={t.actions.viewAll}
            onAction={() => onBrowseCategory('cat_esal_e_sawab')}
            tone="mourning"
          />
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-4 items-start">
            {visibleFateha.map((ev) => (
              <EventCard
                key={ev.id}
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
                currentUid={currentUid}
                onOpenContactRequest={onOpenContactRequest}
              />
            ))}
          </div>
        </section>
      )}

      {/* Today's Events (shown when active today) */}
      {visibleToday.length > 0 && (
        <section aria-label={t.home.todaysEvents} className="space-y-4">
          <SectionHeading
            title={t.home.todaysEvents}
            rightSlot={renderAudienceToggle()}
            actionLabel={t.actions.viewAll}
            onAction={onViewAllEvents}
          />
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-5 items-start">
            {visibleToday.map((ev) => (
              <EventCard
                key={ev.id}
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
                currentUid={currentUid}
                onOpenContactRequest={onOpenContactRequest}
              />
            ))}
          </div>
        </section>
      )}

      {/* 5. Upcoming Community Events */}
      <section aria-label={t.home.upcomingEvents} className="space-y-4">
        <SectionHeading
          title={t.home.upcomingEvents}
          rightSlot={visibleToday.length === 0 ? renderAudienceToggle() : undefined}
          actionLabel={t.actions.viewAll}
          onAction={onViewAllEvents}
        />
        {visibleUpcoming.length > 0 ? (
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-5 items-start">
            {visibleUpcoming.map((ev) => (
              <EventCard
                key={ev.id}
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
                currentUid={currentUid}
                onOpenContactRequest={onOpenContactRequest}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-border bg-surface p-8 text-center space-y-2">
            <Heading level={3} tone="primary">
              No upcoming events in this area yet
            </Heading>
            <Text variant="body" tone="muted">
              Try switching your city or radius, or browse all published gatherings.
            </Text>
          </div>
        )}
      </section>

      {/* 6. Nearby Events (real distance-sorted live listings) */}
      {visibleNearby.length > 0 && (
        <section aria-label="Nearby Events" className="space-y-4">
          <SectionHeading
            title="Nearby Events"
            subtitle={`Closest gatherings within ${radiusKm} km of ${activeNamazCity}`}
            rightSlot={
              onUseCurrentGps ? (
                <button
                  type="button"
                  onClick={onUseCurrentGps}
                  disabled={locatingGps}
                  className="h-9 px-3 rounded-xl border border-border bg-surface hover:border-primary text-xs font-semibold text-primary inline-flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {locatingGps ? (
                    <Icon icon={Loader2} size="sm" className="animate-spin" />
                  ) : (
                    <Icon icon={LocateFixed} size="sm" />
                  )}
                  <span>{locatingGps ? 'Locating...' : 'Use My Location'}</span>
                </button>
              ) : undefined
            }
            actionLabel={t.actions.viewAll}
            onAction={onViewAllEvents}
          />
          <div className="grid grid-cols-2 xl:grid-cols-3 gap-5 items-start">
            {visibleNearby.map((ev) => (
              <EventCard
                key={`nearby_${ev.id}`}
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
                currentUid={currentUid}
                onOpenContactRequest={onOpenContactRequest}
              />
            ))}
          </div>
        </section>
      )}

      {/* 7. Community Brands / Partners */}
      {visibleBrands.length > 0 && (
        <section aria-label={t.commonMisc.communityBrands} className="space-y-4">
          <SectionHeading
            title={t.commonMisc.communityBrands}
            subtitle="Local businesses and community supporters"
            rightSlot={
              onOpenBusinessAd ? (
                <button
                  type="button"
                  onClick={onOpenBusinessAd}
                  className="h-9 px-3.5 rounded-xl border border-accent/55 bg-surface hover:border-primary hover:bg-primary/5 text-xs font-semibold text-primary cursor-pointer transition-colors whitespace-nowrap"
                >
                  Promote Your Business
                </button>
              ) : undefined
            }
            actionLabel={communityBrands.length > visibleBrands.length ? t.actions.viewAll : undefined}
            onAction={communityBrands.length > visibleBrands.length ? onViewAllBrands : undefined}
          />
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            {visibleBrands.map((brand) => (
              <article
                key={brand.id}
                role="button"
                tabIndex={0}
                onClick={() => onSelectBrand(brand)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectBrand(brand);
                  }
                }}
                className="group bg-surface rounded-2xl border border-border shadow-xs hover:border-primary/55 hover:shadow-md p-4 flex flex-col justify-between gap-3 cursor-pointer transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <Icon icon={Store} box boxTone="primary" />
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-accent-ink shrink-0">
                      {brand.badgeLabel}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    <Heading
                      level={3}
                      className="group-hover:text-primary line-clamp-2 transition-colors"
                    >
                      {brand.name}
                    </Heading>
                    <Text variant="caption" className="font-semibold text-primary truncate">
                      {brand.category}
                    </Text>
                    {brand.subtitle && (
                      <Text variant="label" className="text-text-secondary line-clamp-2 pt-0.5">
                        {brand.subtitle}
                      </Text>
                    )}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-border/80 flex items-center justify-between gap-2 text-text-secondary">
                  <span className="inline-flex items-center gap-1 min-w-0 truncate">
                    <Icon icon={MapPin} size="sm" />
                    <Text variant="caption" as="span" className="truncate">
                      {[brand.city, brand.country].filter(Boolean).join(', ')}
                    </Text>
                  </span>
                  <span className="text-xs font-semibold text-primary shrink-0 inline-flex items-center gap-1">
                    <span>Details</span>
                    <Icon icon={ArrowRight} size="sm" />
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

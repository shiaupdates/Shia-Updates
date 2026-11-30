import { useMemo, useState } from 'react';
import {
  BookOpen,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Info,
  MoonStar,
  Settings2,
  WifiOff,
} from 'lucide-react';
import type {
  AttendanceStatus,
  CalendarCacheMeta,
  CommunityEvent,
  EventCategory,
  HijriMonthStartRecord,
  IndianShiaAuthorityId,
  InteqalAnnouncement,
  LanguageCode,
  ShiaOccasionCategory,
  UserGeoLocation,
} from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import {
  formatReadableDate,
  getCategoryLabel,
  getDistanceToEventKm,
  getTodayDateStr,
  isEventOnDate,
  isEventWithinRadius,
  MAX_EVENT_RADIUS_KM,
} from '../utils/formatters';
import { isInteqalPubliclyActive } from '../utils/inteqalExpiry';
import {
  buildIndianShiaTimeline,
  getAuthorityOption,
  getHijriMonthLabel,
  getHijriSpanLabelForGregorianMonth,
  getOccasionsForGregorianDate,
  getOccasionMapForGregorianMonth,
  getUpcomingShiaOccasions,
  gregorianToIndianHijri,
  INDIAN_SHIA_AUTHORITIES,
  OCCASION_CATEGORY_STYLES,
} from '../utils/indianShiaHijri';
import { CategoryIcon } from './CategoryIcon';
import { EventCard } from './EventCard';
import { InteqalCard } from './InteqalViews';

const STORAGE_AUTHORITY_KEY = 'shia_updates_hijri_authority';

interface CalendarViewProps {
  events: CommunityEvent[];
  categories: EventCategory[];
  inteqalAnnouncements?: InteqalAnnouncement[];
  hijriMonthStarts?: HijriMonthStartRecord[];
  hijriCacheMeta?: CalendarCacheMeta;
  isAdmin?: boolean;
  lang: LanguageCode;
  userLocation: UserGeoLocation;
  userAttendanceMap: Record<string, AttendanceStatus>;
  viewDate?: { year: number; month: number };
  onViewDateChange?: (next: { year: number; month: number }) => void;
  selectedDate?: string;
  onSelectedDateChange?: (next: string) => void;
  categoryFilter?: string;
  onCategoryFilterChange?: (next: string) => void;
  onSelectEvent: (event: CommunityEvent) => void;
  onSelectInteqal?: (item: InteqalAnnouncement) => void;
  onCreateEventForDate?: (dateStr: string) => void;
  onOpenAdminCalendar?: () => void;
}

function getOccasionLocalizedTitle(
  occ: { title: string; titleHi?: string; titleUr?: string },
  lang: LanguageCode
): string {
  if (lang === 'hi' && occ.titleHi) return occ.titleHi;
  if (lang === 'ur' && occ.titleUr) return occ.titleUr;
  return occ.title;
}

function getOccasionCategoryLabel(cat: ShiaOccasionCategory, lang: LanguageCode): string {
  const style = OCCASION_CATEGORY_STYLES[cat];
  if (lang === 'hi') return style.labelHi;
  if (lang === 'ur') return style.labelUr;
  return style.label;
}

export function CalendarView({
  events,
  categories,
  inteqalAnnouncements = [],
  hijriMonthStarts = [],
  hijriCacheMeta,
  isAdmin = false,
  lang,
  userLocation,
  userAttendanceMap,
  viewDate: controlledViewDate,
  onViewDateChange,
  selectedDate: controlledSelectedDate,
  onSelectedDateChange,
  categoryFilter: controlledCategoryFilter,
  onCategoryFilterChange,
  onSelectEvent,
  onSelectInteqal,
  onCreateEventForDate,
  onOpenAdminCalendar,
}: CalendarViewProps) {
  const t = TRANSLATIONS[lang];
  const todayStr = getTodayDateStr();

  const [uncontrolledViewDate, setUncontrolledViewDate] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [uncontrolledSelectedDate, setUncontrolledSelectedDate] = useState(todayStr);
  const [uncontrolledCategoryFilter, setUncontrolledCategoryFilter] = useState<string>('all');
  const [selectedAuthority, setSelectedAuthority] = useState<IndianShiaAuthorityId>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_AUTHORITY_KEY) as IndianShiaAuthorityId | null;
      if (saved && INDIAN_SHIA_AUTHORITIES.some((a) => a.id === saved)) {
        return saved;
      }
    } catch {
      // Ignore storage read errors
    }
    return 'primary_india';
  });
  const [upcomingOccasionFilter, setUpcomingOccasionFilter] = useState<'all' | ShiaOccasionCategory>(
    'all'
  );

  const handleAuthorityChange = (nextAuth: IndianShiaAuthorityId) => {
    setSelectedAuthority(nextAuth);
    try {
      localStorage.setItem(STORAGE_AUTHORITY_KEY, nextAuth);
    } catch {
      // Ignore storage write errors
    }
  };

  const viewDate = controlledViewDate ?? uncontrolledViewDate;
  const setViewDate = (
    updater:
      | { year: number; month: number }
      | ((prev: { year: number; month: number }) => { year: number; month: number })
  ) => {
    const next = typeof updater === 'function' ? updater(viewDate) : updater;
    if (onViewDateChange) onViewDateChange(next);
    else setUncontrolledViewDate(next);
  };

  const selectedDate = controlledSelectedDate ?? uncontrolledSelectedDate;
  const setSelectedDate = (next: string) => {
    if (onSelectedDateChange) onSelectedDateChange(next);
    else setUncontrolledSelectedDate(next);
  };

  const categoryFilter = controlledCategoryFilter ?? uncontrolledCategoryFilter;
  const updateCategoryFilter = (next: string) => {
    if (onCategoryFilterChange) onCategoryFilterChange(next);
    else setUncontrolledCategoryFilter(next);
  };

  // Build continuous Indian Shia Hijri timeline anchored to Firestore confirmations
  const hijriTimeline = useMemo(
    () => buildIndianShiaTimeline(hijriMonthStarts, selectedAuthority, 1444, 1453),
    [hijriMonthStarts, selectedAuthority]
  );

  const activeAuthorityMeta = useMemo(
    () => getAuthorityOption(selectedAuthority),
    [selectedAuthority]
  );

  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive),
    [categories]
  );

  const radiusEvents = useMemo(() => {
    return events.filter((ev) => isEventWithinRadius(ev, userLocation, MAX_EVENT_RADIUS_KM));
  }, [events, userLocation]);

  const activeInteqal = useMemo(
    () => inteqalAnnouncements.filter((item) => isInteqalPubliclyActive(item)),
    [inteqalAnnouncements]
  );

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const ev of radiusEvents) {
      counts[ev.categoryId] = (counts[ev.categoryId] || 0) + 1;
    }
    counts['cat_intaqal'] = (counts['cat_intaqal'] || 0) + activeInteqal.length;
    return counts;
  }, [radiusEvents, activeInteqal.length]);

  const scopedEvents = useMemo(() => {
    if (categoryFilter === 'all') return radiusEvents;
    return radiusEvents.filter((ev) => ev.categoryId === categoryFilter);
  }, [radiusEvents, categoryFilter]);

  const scopedInteqal = useMemo(() => {
    if (categoryFilter !== 'all' && categoryFilter !== 'cat_intaqal') return [];
    return activeInteqal;
  }, [activeInteqal, categoryFilter]);

  const categoryColorMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const c of categories) m[c.id] = c.colorHex || '#075B45';
    return m;
  }, [categories]);

  const categoryMap = useMemo(() => {
    const m: Record<string, EventCategory> = {};
    for (const c of categories) m[c.id] = c;
    return m;
  }, [categories]);

  const daysInMonth = new Date(viewDate.year, viewDate.month + 1, 0).getDate();
  const firstDayWeekday = new Date(viewDate.year, viewDate.month, 1).getDay();

  const calendarCells = useMemo(() => {
    const cells: Array<{
      dateStr: string;
      dayNum: number;
      hijri: ReturnType<typeof gregorianToIndianHijri>;
    } | null> = [];
    for (let i = 0; i < firstDayWeekday; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      const mStr = String(viewDate.month + 1).padStart(2, '0');
      const dStr = String(d).padStart(2, '0');
      const dateStr = `${viewDate.year}-${mStr}-${dStr}`;
      cells.push({
        dateStr,
        dayNum: d,
        hijri: gregorianToIndianHijri(dateStr, hijriTimeline),
      });
    }
    return cells;
  }, [viewDate.year, viewDate.month, daysInMonth, firstDayWeekday, hijriTimeline]);

  const monthOccasionsMap = useMemo(
    () => getOccasionMapForGregorianMonth(viewDate.year, viewDate.month, hijriTimeline),
    [viewDate.year, viewDate.month, hijriTimeline]
  );

  const hijriMonthSpan = useMemo(
    () => getHijriSpanLabelForGregorianMonth(viewDate.year, viewDate.month, hijriTimeline, lang),
    [viewDate.year, viewDate.month, hijriTimeline, lang]
  );

  const selectedDateHijri = useMemo(
    () => gregorianToIndianHijri(selectedDate, hijriTimeline),
    [selectedDate, hijriTimeline]
  );

  const selectedDayOccasions = useMemo(
    () => getOccasionsForGregorianDate(selectedDate, hijriTimeline),
    [selectedDate, hijriTimeline]
  );

  const selectedDayEvents = useMemo(() => {
    return scopedEvents.filter((ev) => isEventOnDate(ev, selectedDate));
  }, [scopedEvents, selectedDate]);

  const selectedDayInteqal = useMemo(() => {
    return scopedInteqal.filter((item) => item.burialDate === selectedDate);
  }, [scopedInteqal, selectedDate]);

  const upcomingOccasions = useMemo(() => {
    const allUpcoming = getUpcomingShiaOccasions(todayStr, hijriTimeline, 24, 320);
    if (upcomingOccasionFilter === 'all') return allUpcoming.slice(0, 8);
    return allUpcoming.filter((o) => o.category === upcomingOccasionFilter).slice(0, 8);
  }, [todayStr, hijriTimeline, upcomingOccasionFilter]);

  const monthTitle = new Date(viewDate.year, viewDate.month, 1).toLocaleDateString(
    lang === 'hi' ? 'hi-IN' : lang === 'ur' ? 'ur-PK' : 'en-IN',
    { month: 'long', year: 'numeric' }
  );

  const weekdayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const monthNamesShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const selectableYears = useMemo(() => {
    const base = new Date().getFullYear();
    const years: number[] = [];
    for (let y = base - 2; y <= base + 4; y += 1) years.push(y);
    return years;
  }, []);

  const shiftMonth = (delta: number) => {
    setViewDate((prev) => {
      const dt = new Date(prev.year, prev.month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });
  };

  const jumpToGregorianDate = (dateStr: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
    if (m) {
      setViewDate({ year: Number(m[1]), month: Number(m[2]) - 1 });
    }
    setSelectedDate(dateStr);
  };

  return (
    <div className="space-y-6">
      {/* Top Indian Shia Calendar Header & Authority Configuration */}
      <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <MoonStar className="w-5 h-5 text-[#BD984B] shrink-0" />
              <h1 className="text-lg sm:text-xl font-bold text-[#075B45] tracking-tight">
                {t.calendar.title}
              </h1>
              {hijriCacheMeta?.isOfflineFallback && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#FCF6E8] border border-[#BD984B]/50 text-[11px] font-medium text-[#755718]">
                  <WifiOff className="w-3 h-3" />
                  <span>{t.calendar.offlineCached}</span>
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-[#4E5B61]">{t.calendar.subtitle}</p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="flex flex-col">
              <label
                htmlFor="india-shia-authority-select"
                className="text-[11px] font-medium text-[#4E5B61] mb-1"
              >
                {t.calendar.authorityLabel}
              </label>
              <select
                id="india-shia-authority-select"
                value={selectedAuthority}
                onChange={(e) => handleAuthorityChange(e.target.value as IndianShiaAuthorityId)}
                className="h-10 px-3 rounded-xl border border-[#BD984B]/45 bg-[#FAF7F0] text-xs sm:text-sm font-medium text-[#263238] focus:outline-none focus:border-[#075B45]"
              >
                {INDIAN_SHIA_AUTHORITIES.map((auth) => (
                  <option key={auth.id} value={auth.id}>
                    {auth.name}
                  </option>
                ))}
              </select>
            </div>

            {isAdmin && onOpenAdminCalendar && (
              <button
                type="button"
                onClick={onOpenAdminCalendar}
                className="sm:self-end h-10 px-3.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-xs font-medium hover:bg-[#054635] inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Settings2 className="w-3.5 h-3.5 text-[#BD984B]" />
                <span>Manage Hilal Dates</span>
              </button>
            )}
          </div>
        </div>

        {/* Category Filter Strip for Community Events */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pt-1">
          {activeCategories.map((cat) => {
            const selected = categoryFilter === cat.id;
            const count = categoryCounts[cat.id] || 0;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => updateCategoryFilter(categoryFilter === cat.id ? 'all' : cat.id)}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl border inline-flex items-center gap-2 text-xs sm:text-sm font-medium transition-colors shrink-0 cursor-pointer whitespace-nowrap ${
                  selected
                    ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45] shadow-sm'
                    : 'bg-[#FAF7F0] text-[#263238] border-[#BD984B]/40 hover:border-[#075B45] hover:bg-[#075B45]/5'
                }`}
              >
                <span
                  className="w-6 h-6 rounded-lg flex items-center justify-center text-white shrink-0"
                  style={{ backgroundColor: cat.colorHex || '#075B45' }}
                >
                  <CategoryIcon iconName={cat.iconName} className="w-3.5 h-3.5" />
                </span>
                <span>{getCategoryLabel(cat, lang)}</span>
                <span
                  className={`text-xs tabular-nums ${
                    selected ? 'text-[#FAF7F0]/80' : 'text-[#4E5B61]'
                  }`}
                >
                  ({count})
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Combined Calendar Grid + Inline Full-Page Date Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Unified Monthly Calendar Grid */}
        <div className="lg:col-span-7 bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-4 sm:p-6 space-y-5">
          {/* Calendar Month & Year Navigation Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#263238]">{monthTitle}</h2>
              {hijriMonthSpan.label && (
                <div className="flex flex-wrap items-center gap-2 mt-1">
                  <span className="text-xs sm:text-sm font-semibold text-[#075B45]">
                    {hijriMonthSpan.label}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                      hijriMonthSpan.overallStatus === 'confirmed'
                        ? 'bg-[#075B45]/10 border-[#075B45]/30 text-[#075B45]'
                        : hijriMonthSpan.overallStatus === 'partial'
                        ? 'bg-[#F2ECE0] border-[#BD984B]/40 text-[#263238]'
                        : 'bg-[#FCF6E8] border-[#BD984B]/50 text-[#755718]'
                    }`}
                  >
                    {hijriMonthSpan.overallStatus === 'confirmed' ? (
                      <>
                        <CheckCircle2 className="w-3 h-3" />
                        <span>Confirmed</span>
                      </>
                    ) : hijriMonthSpan.overallStatus === 'partial' ? (
                      <>
                        <Clock className="w-3 h-3" />
                        <span>Confirmed & Estimated</span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-3 h-3" />
                        <span>Estimated (Indian Hilal)</span>
                      </>
                    )}
                  </span>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* Quick Month & Year Jump */}
              <select
                aria-label="Select Gregorian month"
                value={viewDate.month}
                onChange={(e) =>
                  setViewDate({ year: viewDate.year, month: Number(e.target.value) })
                }
                className="h-9 px-2 rounded-lg border border-[#BD984B]/45 bg-[#FAF7F0] text-xs font-medium text-[#263238] focus:outline-none focus:border-[#075B45]"
              >
                {monthNamesShort.map((mName, idx) => (
                  <option key={mName} value={idx}>
                    {mName}
                  </option>
                ))}
              </select>
              <select
                aria-label="Select Gregorian year"
                value={viewDate.year}
                onChange={(e) =>
                  setViewDate({ year: Number(e.target.value), month: viewDate.month })
                }
                className="h-9 px-2 rounded-lg border border-[#BD984B]/45 bg-[#FAF7F0] text-xs font-medium text-[#263238] tabular-nums focus:outline-none focus:border-[#075B45]"
              >
                {selectableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setViewDate({ year: now.getFullYear(), month: now.getMonth() });
                  setSelectedDate(todayStr);
                }}
                className="h-9 px-3 rounded-lg border border-[#BD984B]/45 bg-[#FAF7F0] text-xs font-semibold text-[#075B45] hover:bg-[#075B45]/10 cursor-pointer transition-colors"
              >
                {t.calendar.today}
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="w-9 h-9 rounded-lg border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] flex items-center justify-center hover:bg-[#075B45]/10 hover:text-[#075B45] cursor-pointer transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="w-9 h-9 rounded-lg border border-[#BD984B]/45 bg-[#FAF7F0] text-[#263238] flex items-center justify-center hover:bg-[#075B45]/10 hover:text-[#075B45] cursor-pointer transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-[#4E5B61] border-b border-[#BD984B]/25 pb-2">
            {weekdayLabels.map((w) => (
              <div key={w} className="py-1">
                {w}
              </div>
            ))}
          </div>

          {/* Unified Gregorian + Indian Shia Hijri Grid */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {calendarCells.map((cell, index) => {
              if (!cell) {
                return <div key={`empty-${index}`} className="min-h-[68px] sm:min-h-[80px]" />;
              }

              const dayOccasions = monthOccasionsMap[cell.dateStr] || [];
              const dayEvents = scopedEvents.filter((ev) => isEventOnDate(ev, cell.dateStr));
              const hasInteqal = scopedInteqal.some((item) => item.burialDate === cell.dateStr);
              const isToday = cell.dateStr === todayStr;
              const isSelected = cell.dateStr === selectedDate;
              const hijri = cell.hijri;
              const isNewHijriMonth = hijri?.hijriDay === 1;

              // Religious occasion categories present on this day
              const occasionCategories = Array.from(
                new Set(dayOccasions.map((o) => o.category))
              );

              // Community event colors
              const eventDotColors = Array.from(
                new Set([
                  ...dayEvents.map((ev) => categoryColorMap[ev.categoryId] || '#075B45'),
                  ...(hasInteqal ? [categoryColorMap['cat_intaqal'] || '#263238'] : []),
                ])
              ).slice(0, 2);

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => setSelectedDate(cell.dateStr)}
                  aria-label={`${cell.dateStr}${
                    hijri ? ` — ${hijri.hijriDay} ${hijri.monthName} ${hijri.hijriYear} AH` : ''
                  }`}
                  className={`min-h-[68px] sm:min-h-[80px] p-1 sm:p-1.5 rounded-xl flex flex-col items-center justify-between transition-all cursor-pointer tabular-nums relative border ${
                    isSelected
                      ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45] shadow-sm'
                      : isToday
                      ? 'bg-[#075B45]/10 text-[#075B45] border-[#075B45]/45'
                      : isNewHijriMonth
                      ? 'bg-[#FCF6E8] border-[#BD984B]/60 text-[#263238] hover:bg-[#F7EDD4]'
                      : 'bg-[#FAF7F0]/75 border-[#BD984B]/20 hover:border-[#BD984B]/60 hover:bg-[#FFFDF8] text-[#263238]'
                  }`}
                >
                  {/* Top row: Gregorian Date + New Month Crescent / Estimate indicator */}
                  <div className="w-full flex items-start justify-between px-0.5">
                    <span
                      className={`text-sm sm:text-base font-bold leading-none ${
                        isSelected
                          ? 'text-[#FAF7F0]'
                          : isToday
                          ? 'text-[#075B45]'
                          : 'text-[#263238]'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {isNewHijriMonth && (
                      <span
                        title={`1st ${hijri?.monthName}`}
                        className={`text-[10px] leading-none font-bold ${
                          isSelected ? 'text-[#BD984B]' : 'text-[#BD984B]'
                        }`}
                      >
                        ☾
                      </span>
                    )}
                  </div>

                  {/* Middle row: Indian Shia Hijri Date Underneath */}
                  {hijri && (
                    <div className="w-full text-center leading-tight my-0.5">
                      <div
                        className={`text-[10px] sm:text-[11px] font-medium truncate ${
                          isSelected
                            ? 'text-[#FAF7F0]/90'
                            : isNewHijriMonth
                            ? 'text-[#755718] font-semibold'
                            : 'text-[#4E5B61]'
                        }`}
                      >
                        {hijri.hijriDay}{' '}
                        <span className="hidden sm:inline">{hijri.monthShort}</span>
                        <span className="sm:hidden">
                          {hijri.hijriDay === 1 ? hijri.monthShort : hijri.monthShort}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* Bottom row: Religious Occasions + Community Events Indicators */}
                  <div className="w-full flex items-center justify-center gap-1 min-h-[12px]">
                    {occasionCategories.slice(0, 3).map((cat) => {
                      const style = OCCASION_CATEGORY_STYLES[cat];
                      return (
                        <span
                          key={`${cell.dateStr}-occ-${cat}`}
                          title={getOccasionCategoryLabel(cat, lang)}
                          className="text-[9px] leading-none font-bold"
                          style={{
                            color: isSelected ? '#BD984B' : style.colorHex,
                          }}
                        >
                          {style.markerSymbol}
                        </span>
                      );
                    })}
                    {eventDotColors.map((hex, i) => (
                      <span
                        key={`${cell.dateStr}-ev-${i}`}
                        className="w-1.5 h-1.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: isSelected ? '#FAF7F0' : hex,
                        }}
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Clear Occasion & Confirmation Legend */}
          <div className="pt-3 border-t border-[#BD984B]/25 space-y-2.5">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-[#4E5B61]">
              {t.calendar.legendTitle}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs">
              {(
                ['wiladat', 'shahadat', 'wafat', 'eid', 'occasion'] as ShiaOccasionCategory[]
              ).map((catKey) => {
                const st = OCCASION_CATEGORY_STYLES[catKey];
                return (
                  <span key={catKey} className="inline-flex items-center gap-1.5 text-[#263238]">
                    <span className="font-bold text-xs" style={{ color: st.colorHex }}>
                      {st.markerSymbol}
                    </span>
                    <span>{getOccasionCategoryLabel(catKey, lang)}</span>
                  </span>
                );
              })}
              <span className="inline-flex items-center gap-1.5 text-[#263238]">
                <span className="w-2 h-2 rounded-full bg-[#075B45] inline-block" />
                <span>Community Event / Inteqal</span>
              </span>
            </div>
            <p className="text-[11px] text-[#4E5B61] leading-relaxed">
              Dates follow the Indian Shia community Hilal standard ({activeAuthorityMeta.shortName}).
              Unconfirmed future months are clearly marked <strong>Estimated</strong> until confirmed
              by an administrator from official Indian moon-sighting announcements.
            </p>
          </div>
        </div>

        {/* Selected Date Full-Page Details Panel (Inline inside main page — NO popups) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Gregorian + Indian Shia Hijri Header Card for Selected Day */}
          <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wide text-[#755718]">
                  Selected Date
                </div>
                <h2 className="text-lg font-bold text-[#263238] mt-0.5">
                  {formatReadableDate(selectedDate, lang)}
                </h2>
                {selectedDateHijri && (
                  <div className="text-base font-semibold text-[#075B45] mt-1">
                    {selectedDateHijri.hijriDay}{' '}
                    {getHijriMonthLabel(selectedDateHijri.hijriMonth, lang)}{' '}
                    {selectedDateHijri.hijriYear} AH
                    {lang !== 'en' && (
                      <span className="text-xs font-normal text-[#4E5B61] ms-1.5">
                        ({selectedDateHijri.hijriDay} {selectedDateHijri.monthName}{' '}
                        {selectedDateHijri.hijriYear})
                      </span>
                    )}
                  </div>
                )}
              </div>

              {selectedDateHijri && (
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold border shrink-0 ${
                    selectedDateHijri.status === 'confirmed'
                      ? 'bg-[#075B45]/10 border-[#075B45]/30 text-[#075B45]'
                      : 'bg-[#FCF6E8] border-[#BD984B]/50 text-[#755718]'
                  }`}
                >
                  {selectedDateHijri.status === 'confirmed' ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Confirmed</span>
                    </>
                  ) : (
                    <>
                      <Clock className="w-3.5 h-3.5" />
                      <span>Estimated</span>
                    </>
                  )}
                </span>
              )}
            </div>

            {selectedDateHijri && (
              <div className="rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 p-3 space-y-1.5 text-xs">
                <div className="flex items-center justify-between text-[#4E5B61]">
                  <span className="font-medium">{t.calendar.moonSightingSource}:</span>
                  <span className="font-semibold text-[#263238]">
                    {selectedDateHijri.monthLengthDays}-{t.calendar.monthLengthDays}
                  </span>
                </div>
                <div className="text-[#263238] font-medium">{selectedDateHijri.sourceLabel}</div>
                {selectedDateHijri.status === 'confirmed' ? (
                  <div className="text-[#075B45] flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>{t.calendar.confirmedStatus}</span>
                    {selectedDateHijri.confirmationDate && (
                      <span>
                        · {t.calendar.confirmedOn}{' '}
                        {formatReadableDate(selectedDateHijri.confirmationDate, lang)}
                      </span>
                    )}
                  </div>
                ) : (
                  <div className="text-[#755718] flex items-start gap-1.5">
                    <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#BD984B]" />
                    <span>{t.calendar.estimatedNote}</span>
                  </div>
                )}
                {selectedDateHijri.notes && (
                  <div className="text-[#4E5B61] pt-1 border-t border-[#BD984B]/25">
                    {selectedDateHijri.notes}
                  </div>
                )}
              </div>
            )}

            {onCreateEventForDate && (
              <button
                type="button"
                onClick={() => onCreateEventForDate(selectedDate)}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-[#075B45] text-[#075B45] hover:bg-[#075B45]/5 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <CalendarPlus className="w-4 h-4" />
                <span>{t.calendar.addEventOnDate}</span>
              </button>
            )}
          </div>

          {/* Shia Religious Occasions for Selected Date */}
          <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-[#075B45] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#BD984B]" />
                <span>{t.calendar.religiousOccasions}</span>
              </h3>
              <span className="text-xs font-medium text-[#4E5B61] tabular-nums">
                {selectedDayOccasions.length}
              </span>
            </div>

            {selectedDayOccasions.length === 0 ? (
              <p className="text-xs sm:text-sm text-[#4E5B61] py-2">
                {t.calendar.noOccasionsOnDate}
              </p>
            ) : (
              <div className="space-y-3">
                {selectedDayOccasions.map((occ) => {
                  const st = OCCASION_CATEGORY_STYLES[occ.category];
                  return (
                    <article
                      key={occ.id}
                      className="rounded-xl border border-[#BD984B]/35 bg-[#FAF7F0] p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${st.badgeBgClass} ${st.badgeTextClass}`}
                        >
                          <span>{st.markerSymbol}</span>
                          <span>{getOccasionCategoryLabel(occ.category, lang)}</span>
                        </span>
                        <span className="text-[11px] font-semibold text-[#4E5B61] tabular-nums">
                          {occ.hijriDay} {getHijriMonthLabel(occ.hijriMonth, lang)}
                        </span>
                      </div>
                      <h4 className="text-sm sm:text-base font-bold text-[#263238] leading-snug">
                        {getOccasionLocalizedTitle(occ, lang)}
                      </h4>
                      <p className="text-xs sm:text-sm text-[#263238]/90 leading-relaxed">
                        {occ.shortDescription}
                      </p>
                      <div className="pt-2 border-t border-[#BD984B]/25">
                        <div className="text-[11px] font-semibold uppercase tracking-wide text-[#755718] mb-1">
                          {t.calendar.historicalSignificance}
                        </div>
                        <p className="text-xs text-[#4E5B61] leading-relaxed">
                          {occ.historicalNote}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          {/* Local Community Events & Inteqal Announcements on Selected Date */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-sm sm:text-base font-semibold text-[#075B45] flex items-center gap-2">
                <span className="text-[#BD984B] text-[13.2px] leading-none" aria-hidden="true">♦</span>
                <span>
                  {t.calendar.eventsOnDate} {formatReadableDate(selectedDate, lang)}
                </span>
              </h3>
              <span className="text-xs font-medium text-[#4E5B61] tabular-nums">
                {selectedDayEvents.length + selectedDayInteqal.length}
              </span>
            </div>

            {selectedDayEvents.length === 0 && selectedDayInteqal.length === 0 ? (
              <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/35 p-6 text-center text-xs sm:text-sm text-[#4E5B61]">
                {t.calendar.noEventsOnDate}
              </div>
            ) : (
              <div className="space-y-3">
                {selectedDayInteqal.map((item) => (
                  <InteqalCard
                    key={item.id}
                    item={item}
                    lang={lang}
                    onSelect={(selected) => onSelectInteqal?.(selected)}
                  />
                ))}
                {selectedDayEvents.map((ev) => (
                  <EventCard
                    key={ev.id}
                    event={ev}
                    category={categoryMap[ev.categoryId]}
                    lang={lang}
                    userRsvp={userAttendanceMap[ev.id]}
                    distanceKm={getDistanceToEventKm(ev, userLocation)}
                    onSelect={onSelectEvent}
                    compact
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Upcoming Shia Religious Occasions Section */}
      <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#075B45] flex items-center gap-2">
              <span className="text-[#BD984B] text-[13.2px] leading-none" aria-hidden="true">♦</span>
              <span>{t.calendar.upcomingOccasions}</span>
            </h2>
            <p className="text-xs text-[#4E5B61] mt-0.5">
              Tap any occasion to highlight its date and view full historical details above.
            </p>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setUpcomingOccasionFilter('all')}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer whitespace-nowrap transition-colors ${
                upcomingOccasionFilter === 'all'
                  ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45]'
                  : 'bg-[#FAF7F0] text-[#263238] border-[#BD984B]/40 hover:bg-[#F2ECE0]'
              }`}
            >
              All
            </button>
            {(
              ['wiladat', 'shahadat', 'wafat', 'eid', 'occasion'] as ShiaOccasionCategory[]
            ).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setUpcomingOccasionFilter(cat)}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium border cursor-pointer whitespace-nowrap transition-colors ${
                  upcomingOccasionFilter === cat
                    ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45]'
                    : 'bg-[#FAF7F0] text-[#263238] border-[#BD984B]/40 hover:bg-[#F2ECE0]'
                }`}
              >
                {getOccasionCategoryLabel(cat, lang)}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          {upcomingOccasions.map((occ) => {
            const st = OCCASION_CATEGORY_STYLES[occ.category];
            const isSelected = occ.gregorianDate === selectedDate;
            return (
              <button
                key={`${occ.id}_${occ.gregorianDate}`}
                type="button"
                onClick={() => {
                  jumpToGregorianDate(occ.gregorianDate);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`text-left rounded-xl border p-4 space-y-2 transition-all cursor-pointer ${
                  isSelected
                    ? 'border-[#075B45] bg-[#075B45]/5 ring-1 ring-[#075B45]'
                    : 'border-[#BD984B]/35 bg-[#FAF7F0] hover:border-[#075B45]/60 hover:bg-[#FFFDF8]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border ${st.badgeBgClass} ${st.badgeTextClass}`}
                  >
                    <span>{st.markerSymbol}</span>
                    <span>{getOccasionCategoryLabel(occ.category, lang)}</span>
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                      occ.hijriDateInfo.status === 'confirmed'
                        ? 'bg-[#075B45]/10 border-[#075B45]/25 text-[#075B45]'
                        : 'bg-[#FCF6E8] border-[#BD984B]/45 text-[#755718]'
                    }`}
                  >
                    {occ.hijriDateInfo.status === 'confirmed' ? 'Confirmed' : 'Est.'}
                  </span>
                </div>
                <div className="text-sm font-bold text-[#263238] line-clamp-2 leading-snug">
                  {getOccasionLocalizedTitle(occ, lang)}
                </div>
                <div className="text-xs font-semibold text-[#075B45]">
                  {occ.hijriDay} {getHijriMonthLabel(occ.hijriMonth, lang)}{' '}
                  {occ.hijriDateInfo.hijriYear} AH
                </div>
                <div className="text-xs text-[#4E5B61] tabular-nums">
                  {formatReadableDate(occ.gregorianDate, lang)}
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

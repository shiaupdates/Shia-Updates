import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import {
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Moon,
  RotateCcw,
} from 'lucide-react';
import type {
  AttendanceStatus,
  CalendarCacheMeta,
  CalendarDigitMode,
  CommunityEvent,
  EventCategory,
  HijriMonthStartRecord,
  IndianShiaAuthorityId,
  InteqalAnnouncement,
  LanguageCode,
  ShiaOccasionCategory,
  ShiaOccasionItem,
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
import { isEventPubliclyActive } from '../utils/eventExpiry';
import { isFatehaEvent } from '../utils/eventSearch';
import {
  buildIndianShiaTimeline,
  getHijriMonthLabel,
  getOccasionGroup,
  getOccasionsForGregorianDate,
  getOccasionMapForGregorianMonth,
  getUpcomingShiaOccasions,
  gregorianToIndianHijri,
  INDIAN_SHIA_AUTHORITIES,
  mergeShiaOccasions,
  OCCASION_CATEGORY_STYLES,
  toUrduDigits,
  URDU_SCRIPT_MONTH_NAMES,
} from '../utils/indianShiaHijri';
import type { OccasionGroup } from '../utils/indianShiaHijri';
import { CategoryIcon } from './CategoryIcon';
import type { ContactRequestTarget } from './ContactRequestModal';
import { EventCard } from './EventCard';
import { PeekCarousel } from './PeekCarousel';
import { Card, Heading, Icon, Text } from './ui';
import { THEME_COLORS } from '../theme/designTokens';

const STORAGE_AUTHORITY_KEY = 'shia_updates_hijri_authority';

interface CalendarViewProps {
  events: CommunityEvent[];
  categories: EventCategory[];
  inteqalAnnouncements?: InteqalAnnouncement[];
  hijriMonthStarts?: HijriMonthStartRecord[];
  shiaOccasionOverrides?: ShiaOccasionItem[];
  hijriCacheMeta?: CalendarCacheMeta;
  isAdmin?: boolean;
  lang: LanguageCode;
  userLocation: UserGeoLocation;
  radiusKm?: number;
  userAttendanceMap: Record<string, AttendanceStatus>;
  currentUid?: string | null;
  onOpenContactRequest?: (target: ContactRequestTarget) => void;
  viewDate?: { year: number; month: number };
  onViewDateChange?: (next: { year: number; month: number }) => void;
  selectedDate?: string;
  onSelectedDateChange?: (next: string) => void;
  categoryFilter?: string;
  onCategoryFilterChange?: (next: string) => void;
  digitMode?: CalendarDigitMode;
  onDigitModeChange?: (next: CalendarDigitMode) => void;
  showHijri?: boolean;
  onShowHijriChange?: (next: boolean) => void;
  onSelectEvent: (event: CommunityEvent) => void;
  onSelectInteqal?: (item: InteqalAnnouncement) => void;
  onSelectInteqalById?: (inteqalId: string) => void;
  onOpenAdminCalendar?: () => void;
}

function containsArabicScript(value?: string): boolean {
  return Boolean(value && /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(value));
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

function getOccasionGroupLabel(group: OccasionGroup, lang: LanguageCode): string {
  const dict = TRANSLATIONS[lang];
  return group === 'mourning' ? dict.commonMisc.mourningGroup : dict.commonMisc.celebrationGroup;
}

const GROUP_CELL_TINTS: Record<OccasionGroup, string> = {
  mourning: 'bg-mourning-tint border-mourning-deep/35 text-mourning-deep hover:bg-mourning-border',
  celebration: 'bg-maroon-soft border-maroon/35 text-maroon hover:bg-maroon-soft',
};

const GROUP_BADGE_STYLES: Record<OccasionGroup, string> = {
  mourning: 'bg-mourning-deep/10 border-mourning-deep/25 text-mourning-deep',
  celebration: 'bg-maroon/10 border-maroon/30 text-maroon',
};

function OccasionRhombusSvg({
  group,
  onDarkBg = false,
  className = 'w-2.5 h-2.5 shrink-0',
}: {
  group: OccasionGroup;
  onDarkBg?: boolean;
  className?: string;
}) {
  const fill = group === 'mourning' ? THEME_COLORS.mourningDeep : THEME_COLORS.maroon;
  const stroke = onDarkBg ? THEME_COLORS.ivory : undefined;
  return (
    <svg
      viewBox="0 0 24 24"
      className={className}
      aria-hidden="true"
      data-occasion-rhombus={group}
    >
      <path
        d="M12 2L22 12L12 22L2 12Z"
        fill={fill}
        stroke={stroke}
        strokeWidth={onDarkBg ? 1.75 : undefined}
      />
    </svg>
  );
}

export function CalendarView({
  events,
  categories,
  hijriMonthStarts = [],
  shiaOccasionOverrides = [],
  isAdmin = false,
  lang,
  userLocation,
  radiusKm = MAX_EVENT_RADIUS_KM,
  userAttendanceMap,
  currentUid,
  onOpenContactRequest,
  viewDate: controlledViewDate,
  onViewDateChange,
  selectedDate: controlledSelectedDate,
  onSelectedDateChange,
  categoryFilter: controlledCategoryFilter,
  onCategoryFilterChange,
  digitMode: controlledDigitMode,
  onDigitModeChange,
  showHijri: controlledShowHijri,
  onShowHijriChange,
  onSelectEvent,
  onOpenAdminCalendar,
}: CalendarViewProps) {
  const t = TRANSLATIONS[lang];
  const todayStr = getTodayDateStr();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const [uncontrolledViewDate, setUncontrolledViewDate] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [uncontrolledSelectedDate, setUncontrolledSelectedDate] = useState(todayStr);
  const [uncontrolledCategoryFilter, setUncontrolledCategoryFilter] = useState<string>('all');
  const [uncontrolledDigitMode, setUncontrolledDigitMode] = useState<CalendarDigitMode>('urdu');
  const [uncontrolledShowHijri, setUncontrolledShowHijri] = useState<boolean>(true);
  const [moonDetailsOpen, setMoonDetailsOpen] = useState(false);
  const [selectedAuthority] = useState<IndianShiaAuthorityId>(() => {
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
  const [upcomingOccasionFilter, setUpcomingOccasionFilter] = useState<'all' | OccasionGroup>('all');
  const swipeStartRef = useRef<{ x: number; y: number; pointerId: number } | null>(null);
  const suppressNextClickRef = useRef(false);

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

  const digitMode = controlledDigitMode ?? uncontrolledDigitMode;
  const setDigitMode = (next: CalendarDigitMode) => {
    if (onDigitModeChange) onDigitModeChange(next);
    else setUncontrolledDigitMode(next);
  };

  const showHijri = controlledShowHijri ?? uncontrolledShowHijri;
  const setShowHijri = (next: boolean) => {
    if (onShowHijriChange) onShowHijriChange(next);
    else setUncontrolledShowHijri(next);
  };

  const formatHijriNumber = (val: number | string) =>
    digitMode === 'urdu' ? toUrduDigits(val) : String(val);

  const categoryFilter = controlledCategoryFilter ?? uncontrolledCategoryFilter;
  const setCategoryFilter = (next: string) => {
    if (onCategoryFilterChange) onCategoryFilterChange(next);
    else setUncontrolledCategoryFilter(next);
  };

  const mergedOccasions = useMemo(
    () => mergeShiaOccasions(shiaOccasionOverrides),
    [shiaOccasionOverrides]
  );

  // Build continuous Indian Shia Hijri timeline anchored to Firestore confirmations
  const hijriTimeline = useMemo(
    () => buildIndianShiaTimeline(hijriMonthStarts, selectedAuthority, 1444, 1453),
    [hijriMonthStarts, selectedAuthority]
  );

  const radiusEvents = useMemo(() => {
    return events.filter(
      (ev) =>
        isEventPubliclyActive(ev, nowMs) &&
        isEventWithinRadius(ev, userLocation, radiusKm) &&
        !isFatehaEvent(ev)
    );
  }, [events, userLocation, radiusKm, nowMs]);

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
    () =>
      getOccasionMapForGregorianMonth(
        viewDate.year,
        viewDate.month,
        hijriTimeline,
        mergedOccasions
      ),
    [viewDate.year, viewDate.month, hijriTimeline, mergedOccasions]
  );

  const spannedHijriMonths = useMemo(() => {
    const mStr = String(viewDate.month + 1).padStart(2, '0');
    const firstDate = `${viewDate.year}-${mStr}-01`;
    const lastDate = `${viewDate.year}-${mStr}-${String(daysInMonth).padStart(2, '0')}`;
    return hijriTimeline.filter((m) => !(m.endDate < firstDate || m.startDate > lastDate));
  }, [viewDate.year, viewDate.month, daysInMonth, hijriTimeline]);

  const selectedDateHijri = useMemo(
    () => gregorianToIndianHijri(selectedDate, hijriTimeline),
    [selectedDate, hijriTimeline]
  );

  const selectedDayOccasions = useMemo(
    () => getOccasionsForGregorianDate(selectedDate, hijriTimeline, mergedOccasions),
    [selectedDate, hijriTimeline, mergedOccasions]
  );

  const selectedDayAllEvents = useMemo(() => {
    return radiusEvents.filter((ev) => isEventOnDate(ev, selectedDate, nowMs));
  }, [radiusEvents, selectedDate, nowMs]);

  const presentDayCategoryIds = useMemo(() => {
    const ids = new Set<string>();
    for (const ev of selectedDayAllEvents) {
      if (ev.categoryId) ids.add(ev.categoryId);
    }
    return ids;
  }, [selectedDayAllEvents]);

  const effectiveDayCategoryFilter =
    categoryFilter !== 'all' && presentDayCategoryIds.has(categoryFilter)
      ? categoryFilter
      : 'all';

  const selectedDayEvents = useMemo(() => {
    if (effectiveDayCategoryFilter === 'all') return selectedDayAllEvents;
    return selectedDayAllEvents.filter((ev) => ev.categoryId === effectiveDayCategoryFilter);
  }, [selectedDayAllEvents, effectiveDayCategoryFilter]);

  const allUpcomingOccasions = useMemo(() => {
    return getUpcomingShiaOccasions(
      todayStr,
      hijriTimeline,
      48,
      365,
      mergedOccasions
    );
  }, [todayStr, hijriTimeline, mergedOccasions]);

  const filteredAllOccasions = useMemo(() => {
    if (upcomingOccasionFilter === 'all') return allUpcomingOccasions;
    return allUpcomingOccasions.filter((o) => getOccasionGroup(o) === upcomingOccasionFilter);
  }, [allUpcomingOccasions, upcomingOccasionFilter]);

  const monthTitle = new Date(viewDate.year, viewDate.month, 1).toLocaleDateString(
    lang === 'hi' ? 'hi-IN' : lang === 'ur' ? 'ur-PK' : 'en-IN',
    { month: 'long', year: 'numeric' }
  );

  const weekdayLabels = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  const shiftMonth = (delta: number) => {
    setViewDate((prev) => {
      const dt = new Date(prev.year, prev.month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });
  };

  const handleCalendarPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    swipeStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      pointerId: e.pointerId,
    };
    suppressNextClickRef.current = false;
  };

  const handleCalendarPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const start = swipeStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;
    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;

    if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      suppressNextClickRef.current = true;
    } else if (Math.abs(dy) > 16 && Math.abs(dy) > Math.abs(dx)) {
      swipeStartRef.current = null;
    }
  };

  const finishCalendarSwipe = (e: ReactPointerEvent<HTMLDivElement>, cancelled = false) => {
    const start = swipeStartRef.current;
    if (!start || start.pointerId !== e.pointerId) return;

    const dx = e.clientX - start.x;
    const dy = e.clientY - start.y;
    swipeStartRef.current = null;

    if (!cancelled && Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      suppressNextClickRef.current = true;
      shiftMonth(dx < 0 ? 1 : -1);
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 80);
    } else if (suppressNextClickRef.current) {
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 80);
    }
  };

  const jumpToGregorianDate = (dateStr: string) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
    if (m) {
      setViewDate({ year: Number(m[1]), month: Number(m[2]) - 1 });
    }
    setSelectedDate(dateStr);
  };

  const isViewingTodayMonth = (() => {
    const now = new Date();
    return viewDate.year === now.getFullYear() && viewDate.month === now.getMonth();
  })();

  return (
    <div className="ds-stack-sections">
      {/* Main Combined Calendar Grid + Inline Full-Page Date Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-[var(--ds-gap-sections)] items-start">
        {/* Unified Monthly Calendar Grid */}
        <div
          onPointerDown={handleCalendarPointerDown}
          onPointerMove={handleCalendarPointerMove}
          onPointerUp={(e) => finishCalendarSwipe(e, false)}
          onPointerCancel={(e) => finishCalendarSwipe(e, true)}
          onClickCapture={(e) => {
            if (suppressNextClickRef.current) {
              e.stopPropagation();
              e.preventDefault();
              suppressNextClickRef.current = false;
            }
          }}
          className="lg:col-span-7 bg-surface rounded-2xl border border-border shadow-xs ds-card-pad sm:p-4 flex flex-col gap-2.5 touch-pan-y select-none min-w-0"
        >
          {/* Calendar Month Header: English left, Urdu Script Hijri right in 2 full non-clipped lines */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 shrink-0">
              <Heading level={2}>{monthTitle}</Heading>
              <Text variant="caption" className="mt-0.5">
                {t.calendar.swipeHint}
              </Text>
            </div>

            {showHijri && spannedHijriMonths.length > 0 && (
              <div
                dir="rtl"
                lang="ur"
                className="font-urdu text-right text-sm sm:text-base font-semibold text-primary py-1 min-w-0 max-w-[62%] break-words overflow-visible"
              >
                {spannedHijriMonths.length === 1 ? (
                  <>
                    <div className="whitespace-normal">
                      {URDU_SCRIPT_MONTH_NAMES[spannedHijriMonths[0].hijriMonth]}
                    </div>
                    <div className="text-xs sm:text-sm text-accent-ink whitespace-normal">
                      {formatHijriNumber(spannedHijriMonths[0].hijriYear)}{' '}
                      {digitMode === 'urdu' ? 'ھ' : 'AH'}
                    </div>
                  </>
                ) : (
                  (() => {
                    const first = spannedHijriMonths[0];
                    const last = spannedHijriMonths[spannedHijriMonths.length - 1];
                    return (
                      <>
                        <div className="whitespace-normal">
                          {URDU_SCRIPT_MONTH_NAMES[first.hijriMonth]}
                          {first.hijriYear !== last.hijriYear
                            ? ` ${formatHijriNumber(first.hijriYear)}`
                            : ''}{' '}
                          –
                        </div>
                        <div className="text-xs sm:text-sm text-accent-ink whitespace-normal">
                          {URDU_SCRIPT_MONTH_NAMES[last.hijriMonth]}{' '}
                          {formatHijriNumber(last.hijriYear)} {digitMode === 'urdu' ? 'ھ' : 'AH'}
                        </div>
                      </>
                    );
                  })()
                )}
              </div>
            )}
          </div>

          {/* Calendar Controls: "Aaj" Quick Return + Hijri On/Off + Urdu/English Digits */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={() => jumpToGregorianDate(todayStr)}
              className={`px-3 py-1.5 min-h-12 rounded-xl border ds-caption font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                selectedDate === todayStr && isViewingTodayMonth
                  ? 'bg-primary text-white border-primary'
                  : 'bg-bg text-primary border-primary/40 hover:bg-primary/10'
              }`}
            >
              <Icon icon={RotateCcw} size="sm" />
              <span>{t.calendar.aajButton}</span>
            </button>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowHijri(!showHijri)}
                aria-pressed={showHijri}
                className={`px-3 py-1.5 min-h-12 rounded-xl border ds-caption font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  showHijri
                    ? 'bg-primary/10 text-primary border-primary/35'
                    : 'bg-bg text-text-secondary border-border'
                }`}
              >
                <Icon icon={showHijri ? Eye : EyeOff} size="sm" />
                <span>{showHijri ? t.calendar.hijriOn : t.calendar.hijriOff}</span>
              </button>

              {showHijri && (
                <div className="inline-flex rounded-xl border border-border bg-bg p-0.5">
                  <button
                    type="button"
                    onClick={() => setDigitMode('urdu')}
                    className={`px-2.5 py-1 min-h-10 rounded-lg ds-caption font-semibold cursor-pointer transition-colors ${
                      digitMode === 'urdu'
                        ? 'bg-primary text-white'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {t.calendar.digitsUrdu}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDigitMode('english')}
                    className={`px-2.5 py-1 min-h-10 rounded-lg ds-caption font-semibold cursor-pointer transition-colors ${
                      digitMode === 'english'
                        ? 'bg-primary text-white'
                        : 'text-text-secondary hover:text-text-primary'
                    }`}
                  >
                    {t.calendar.digitsEnglish}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center ds-caption font-semibold text-text-secondary border-b border-border pb-1.5">
            {weekdayLabels.map((w) => (
              <div key={w} className="py-1 min-w-0 truncate">
                {w}
              </div>
            ))}
          </div>

          {/* Unified Gregorian + Indian Shia Hijri Grid */}
          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {calendarCells.map((cell, index) => {
              if (!cell) {
                return <div key={`empty-${index}`} className="min-h-[60px] sm:min-h-[76px]" />;
              }

              const dayOccasions = monthOccasionsMap[cell.dateStr] || [];
              const isToday = cell.dateStr === todayStr;
              const isSelected = cell.dateStr === selectedDate;
              const hijri = cell.hijri;

              const hasMourning = dayOccasions.some((o) => getOccasionGroup(o) === 'mourning');
              const hasCelebration = dayOccasions.some(
                (o) => getOccasionGroup(o) === 'celebration'
              );
              const dayGroups: OccasionGroup[] = [
                ...(hasMourning ? (['mourning'] as const) : []),
                ...(hasCelebration ? (['celebration'] as const) : []),
              ];
              const primaryGroup: OccasionGroup | null = hasMourning
                ? 'mourning'
                : hasCelebration
                ? 'celebration'
                : null;

              let cellSurfaceClass =
                'bg-bg/80 border-border hover:border-border-strong hover:bg-surface text-text-primary';

              if (isSelected) {
                cellSurfaceClass =
                  'bg-primary text-white border-primary shadow-xs ring-2 ring-primary/25';
              } else if (isToday) {
                cellSurfaceClass =
                  'bg-primary/10 text-primary border-primary ring-2 ring-primary/25';
              } else if (primaryGroup) {
                cellSurfaceClass = GROUP_CELL_TINTS[primaryGroup];
              }

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  data-compact-icon="true"
                  onClick={() => setSelectedDate(cell.dateStr)}
                  aria-label={`${cell.dateStr}${
                    hijri ? ` — ${hijri.hijriDay} ${hijri.monthName} ${hijri.hijriYear} AH` : ''
                  }`}
                  className={`min-h-[62px] sm:min-h-[78px] min-w-0 p-1 sm:p-1.5 rounded-xl flex flex-col items-center justify-between transition-all cursor-pointer tabular-nums relative border ${cellSurfaceClass}`}
                >
                  {/* Top row: English Gregorian Date */}
                  <div className="w-full flex items-center justify-center pt-0.5">
                    <span
                      className={`text-base sm:text-lg font-semibold leading-none ${
                        isSelected
                          ? 'text-white'
                          : isToday
                          ? 'text-primary'
                          : 'text-text-primary'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                  </div>

                  {/* Middle row: Smaller Hijri Day Underneath (>=0.75rem floor, scales with Text Size setting) */}
                  {showHijri && hijri && (
                    <div className="w-full text-center leading-none my-0.5 min-w-0">
                      <span
                        lang={digitMode === 'urdu' ? 'ur' : undefined}
                        className={`inline-block leading-none ds-caption font-medium ${
                          isSelected
                            ? 'text-white/90'
                            : primaryGroup
                            ? 'opacity-90'
                            : 'text-text-secondary'
                        }`}
                      >
                        {formatHijriNumber(hijri.hijriDay)}
                      </span>
                    </div>
                  )}

                  {/* Bottom row: Strictly 2 Rhombus Indicators (Black = Mourning, Maroon = Celebration; both side by side if same day) */}
                  <div className="w-full flex items-center justify-center gap-1 min-h-[12px]">
                    {dayGroups.map((group) => (
                      <OccasionRhombusSvg
                        key={`${cell.dateStr}-${group}`}
                        group={group}
                        onDarkBg={isSelected}
                        className="w-2.5 h-2.5 shrink-0"
                      />
                    ))}
                  </div>
                </button>
              );
            })}
          </div>

        </div>

        {/* Selected Date Full-Page Details Panel (Inline inside main page) */}
        <div className="lg:col-span-5 ds-stack-sections min-w-0">
          {/* Gregorian + single Hijri caption Header Card for Selected Day */}
          <Card noPadding className="ds-card-pad sm:p-4 flex flex-col gap-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 w-full">
                <Text variant="caption" className="font-semibold uppercase tracking-wide text-accent-ink">
                  {selectedDate === todayStr ? t.calendar.today : 'Selected Date'}
                </Text>
                <Heading level={2} className="mt-0.5 break-words">
                  {formatReadableDate(selectedDate, lang)}
                </Heading>
                {showHijri && selectedDateHijri && (
                  <Text variant="caption" className="mt-0.5 block">
                    {formatHijriNumber(selectedDateHijri.hijriDay)}{' '}
                    {getHijriMonthLabel(selectedDateHijri.hijriMonth, lang)}{' '}
                    {formatHijriNumber(selectedDateHijri.hijriYear)} AH
                  </Text>
                )}
              </div>
            </div>

            {showHijri && selectedDateHijri && (() => {
              const adj = selectedDateHijri.adjustmentDays ?? 0;
              const adjLabel = adj === 0 ? 'Standard' : adj > 0 ? `+${adj} Day` : `${adj} Day`;
              return (
                <div className="rounded-xl bg-bg border border-border overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setMoonDetailsOpen((prev) => !prev)}
                    aria-expanded={moonDetailsOpen}
                    className="w-full min-h-12 px-3 py-2 flex items-center justify-between gap-2 text-left ds-caption font-semibold text-text-primary hover:bg-surface-subtle cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Icon icon={Moon} size="md" className="text-primary" />
                      <span className="truncate">
                        India Moon-Sighting: <span className="text-primary">{adjLabel}</span>
                      </span>
                    </span>
                    <Icon icon={moonDetailsOpen ? ChevronUp : ChevronDown} size="md" className="text-text-secondary" />
                  </button>

                  {moonDetailsOpen && (
                    <div className="px-3 pb-3 pt-2 border-t border-border space-y-1.5 ds-caption">
                      <div className="flex flex-wrap items-center justify-between gap-1 text-text-secondary">
                        <span>Adjustment:</span>
                        <span className="font-semibold text-text-primary tabular-nums">
                          {adj === 0 ? 'Standard (0 days)' : `${adj > 0 ? `+${adj}` : adj} day`}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-1 text-text-secondary">
                        <span>{t.calendar.moonSightingSource}:</span>
                        <span className="font-semibold text-text-primary">
                          {selectedDateHijri.monthLengthDays}-{t.calendar.monthLengthDays} ·{' '}
                          {selectedDateHijri.status === 'confirmed' ? 'Confirmed' : 'Estimated'}
                        </span>
                      </div>
                      <div className="text-text-primary font-medium break-words">
                        {selectedDateHijri.sourceLabel}
                      </div>
                      <div className="text-primary font-medium pt-1.5 border-t border-border break-words">
                        {selectedDateHijri.notes
                          ? `Note: ${selectedDateHijri.notes}`
                          : t.commonMisc.moonNoteEmpty}
                      </div>
                      {isAdmin && onOpenAdminCalendar && (
                        <button
                          type="button"
                          data-compact-icon="true"
                          onClick={onOpenAdminCalendar}
                          className="ds-caption font-semibold text-primary hover:underline cursor-pointer pt-0.5 min-h-10 inline-flex items-center"
                        >
                          Edit Moon-Sighting Adjustment
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
          </Card>

          {/* Shia Religious Occasions for Selected Date (hidden when none) */}
          {selectedDayOccasions.length > 0 && (
            <Card noPadding className="ds-card-pad sm:p-4 ds-stack-title">
              <div className="flex items-center justify-between gap-2">
                <Heading level={3} tone="primary" className="flex items-center gap-2">
                  <Icon icon={BookOpen} size="md" />
                  <span>{t.calendar.religiousOccasions}</span>
                </Heading>
                <Text variant="caption" as="span" className="tabular-nums">
                  {selectedDayOccasions.length}
                </Text>
              </div>

              <div className="ds-stack-cards">
                {selectedDayOccasions.map((occ) => {
                  const group = getOccasionGroup(occ);
                  return (
                    <article
                      key={occ.id}
                      className="rounded-xl border border-border bg-bg ds-card-pad flex flex-col gap-1.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md ds-caption font-semibold border ${GROUP_BADGE_STYLES[group]}`}
                        >
                          <OccasionRhombusSvg group={group} className="w-2.5 h-2.5 shrink-0" />
                          <span>{getOccasionCategoryLabel(occ.category, lang)}</span>
                        </span>
                        <Text variant="caption" as="span" className="font-semibold tabular-nums">
                          {formatHijriNumber(occ.hijriDay)}
                          {occ.endDay ? `–${formatHijriNumber(occ.endDay)}` : ''}{' '}
                          {getHijriMonthLabel(occ.hijriMonth, lang)}
                        </Text>
                      </div>
                      <Heading level={3} className="break-words flex items-start gap-2">
                        <OccasionRhombusSvg group={group} className="w-2.5 h-2.5 shrink-0 mt-2" />
                        <span
                          className={
                            lang !== 'ur' && containsArabicScript(getOccasionLocalizedTitle(occ, lang))
                              ? 'font-arabic text-base sm:text-lg leading-[1.8] font-medium'
                              : undefined
                          }
                        >
                          {getOccasionLocalizedTitle(occ, lang)}
                        </span>
                      </Heading>
                      {occ.titleUr && lang !== 'ur' && (
                        <div
                          dir="rtl"
                          lang="ur"
                          className="font-urdu text-sm font-semibold text-primary text-right"
                        >
                          {occ.titleUr}
                        </div>
                      )}
                      <Text
                        variant="body"
                        className={`break-words ${
                          containsArabicScript(occ.shortDescription)
                            ? 'font-arabic leading-[1.8] font-medium'
                            : ''
                        }`}
                      >
                        {occ.shortDescription}
                      </Text>
                      {occ.historicalNote && (
                        <div className="pt-2 border-t border-border">
                          <Text variant="caption" className="font-semibold uppercase tracking-wide text-accent-ink mb-1">
                            {t.calendar.historicalSignificance}
                          </Text>
                          <Text
                            variant="label"
                            className={`text-text-secondary break-words ${
                              containsArabicScript(occ.historicalNote)
                                ? 'font-arabic leading-[1.8] font-medium'
                                : ''
                            }`}
                          >
                            {occ.historicalNote}
                          </Text>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </Card>
          )}

          {/* Normal Community Events on Selected Date (no Inteqal, no Esal E Sawab; hidden when none) */}
          {selectedDayAllEvents.length > 0 && (
            <div className="ds-stack-title">
              <div className="flex items-center justify-between gap-2 px-1">
                <Heading level={3} tone="primary" className="flex items-center gap-2 min-w-0">
                  <Icon icon={CalendarDays} size="md" />
                  <span className="break-words">
                    {t.calendar.eventsOnDate} {formatReadableDate(selectedDate, lang)}
                  </span>
                </Heading>
                <Text variant="caption" as="span" className="tabular-nums shrink-0">
                  {selectedDayEvents.length}
                </Text>
              </div>

              {/* Category Filter Chips — only shown when more than one category exists on this date */}
              {presentDayCategoryIds.size > 1 && (
                <div
                  role="group"
                  aria-label="Filter calendar events by category"
                  className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
                >
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={`min-h-12 px-3 py-1.5 rounded-xl border ds-label font-semibold shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                      effectiveDayCategoryFilter === 'all'
                        ? 'bg-primary text-white border-primary'
                        : 'bg-surface text-text-primary border-border hover:border-primary'
                    }`}
                  >
                    All
                  </button>
                  {categories
                    .filter((c) => c.isActive && presentDayCategoryIds.has(c.id))
                    .map((cat) => {
                      const active = effectiveDayCategoryFilter === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setCategoryFilter(active ? 'all' : cat.id)}
                          className={`min-h-12 px-3 py-1.5 rounded-xl border inline-flex items-center gap-2 ds-label font-medium shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-primary text-white border-primary'
                              : 'bg-surface text-text-primary border-border hover:border-primary'
                          }`}
                        >
                          <span className="w-6 h-6 rounded-md bg-primary text-white flex items-center justify-center shrink-0">
                            <CategoryIcon iconName={cat.iconName} className="ds-icon-sm" />
                          </span>
                          <span>{getCategoryLabel(cat, lang)}</span>
                        </button>
                      );
                    })}
                </div>
              )}

              <div className="ds-stack-cards">
                {selectedDayEvents.map((ev) => (
                  <EventCard
                    key={ev.id}
                    event={ev}
                    category={categoryMap[ev.categoryId]}
                    lang={lang}
                    hijriMonthStarts={hijriMonthStarts}
                    userRsvp={userAttendanceMap[ev.id]}
                    distanceKm={getDistanceToEventKm(ev, userLocation)}
                    currentUid={currentUid}
                    onOpenContactRequest={onOpenContactRequest}
                    onSelect={onSelectEvent}
                    compact
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Shia Religious Occasions Section (Unified PeekCarousel, single tab row below heading) */}
      {filteredAllOccasions.length > 0 && (
        <Card as="section" noPadding className="ds-card-pad sm:p-4">
          <PeekCarousel
            items={filteredAllOccasions}
            itemKey={(occ) => `${occ.id}_${occ.gregorianDate}`}
            ariaLabel={t.calendar.upcomingOccasions}
            cardWidth="86%"
            gap={12}
            title={
              <Heading level={2} tone="primary" className="flex items-center gap-2">
                <Icon icon={BookOpen} size="md" />
                <span>{t.calendar.upcomingOccasions}</span>
              </Heading>
            }
            headingBelow={
              <div
                role="tablist"
                aria-label="Filter upcoming occasions"
                className="flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar max-w-full pb-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={upcomingOccasionFilter === 'all'}
                  onClick={() => setUpcomingOccasionFilter('all')}
                  className={`min-h-12 px-3 py-1.5 rounded-xl ds-label font-semibold border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    upcomingOccasionFilter === 'all'
                      ? 'bg-primary text-white border-primary'
                      : 'bg-bg text-text-primary border-border hover:bg-surface-subtle'
                  }`}
                >
                  All
                </button>
                {(['mourning', 'celebration'] as OccasionGroup[]).map((group) => {
                  const active = upcomingOccasionFilter === group;
                  return (
                    <button
                      key={group}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setUpcomingOccasionFilter(group)}
                      className={`min-h-12 px-3 py-1.5 rounded-xl ds-label font-semibold border inline-flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? group === 'mourning'
                            ? 'bg-mourning-deep text-white border-mourning-deep'
                            : 'bg-maroon text-white border-maroon'
                          : 'bg-bg text-text-primary border-border hover:bg-surface-subtle'
                      }`}
                    >
                      <OccasionRhombusSvg
                        group={group}
                        onDarkBg={active}
                        className="w-2.5 h-2.5 shrink-0"
                      />
                      <span>{getOccasionGroupLabel(group, lang)}</span>
                    </button>
                  );
                })}
              </div>
            }
            renderItem={(occ, _idx, ctx) => {
              const group = getOccasionGroup(occ);
              const isSelected = occ.gregorianDate === selectedDate;
              return (
                <button
                  type="button"
                  onClick={() => {
                    if (ctx.shouldSuppressClick()) return;
                    jumpToGregorianDate(occ.gregorianDate);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`w-full flex flex-col text-left rounded-xl border ds-card-pad gap-2 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-primary bg-primary/5 ring-1 ring-primary'
                      : 'border-border bg-bg hover:border-primary/60 hover:bg-surface'
                  }`}
                >
                  <div className="flex flex-col gap-1.5 w-full">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md ds-caption font-semibold border ${GROUP_BADGE_STYLES[group]}`}
                      >
                        <OccasionRhombusSvg group={group} className="w-2.5 h-2.5 shrink-0" />
                        <span>{getOccasionGroupLabel(group, lang)}</span>
                      </span>
                    </div>
                    <Heading level={3} className="whitespace-normal break-words flex items-start gap-2">
                      <OccasionRhombusSvg group={group} className="w-2.5 h-2.5 shrink-0 mt-2" />
                      <span
                        className={
                          lang !== 'ur' && containsArabicScript(getOccasionLocalizedTitle(occ, lang))
                            ? 'font-arabic leading-[1.8] font-medium'
                            : undefined
                        }
                      >
                        {getOccasionLocalizedTitle(occ, lang)}
                      </span>
                    </Heading>
                  </div>
                  <div className="flex flex-col gap-0.5 pt-2 border-t border-border w-full">
                    <Text variant="caption" className="font-semibold text-primary whitespace-normal break-words">
                      {formatHijriNumber(occ.hijriDay)} {getHijriMonthLabel(occ.hijriMonth, lang)}{' '}
                      {formatHijriNumber(occ.hijriDateInfo.hijriYear)} AH
                    </Text>
                    <Text variant="caption" className="tabular-nums">
                      {formatReadableDate(occ.gregorianDate, lang)}
                    </Text>
                  </div>
                </button>
              );
            }}
          />
        </Card>
      )}
    </div>
  );
}

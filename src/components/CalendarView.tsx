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
import { isInteqalPubliclyActive } from '../utils/inteqalExpiry';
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
import { InteqalCard } from './InteqalViews';
import { PeekCarousel } from './PeekCarousel';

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
  if (lang === 'ur') {
    return group === 'mourning' ? 'عزاداری / غم' : 'جشن / خوشی';
  }
  if (lang === 'hi') {
    return group === 'mourning' ? 'शोक / अज़ादारी' : 'जश्न / खुशी';
  }
  return group === 'mourning' ? 'Mourning' : 'Celebration';
}

const GROUP_CELL_TINTS: Record<OccasionGroup, string> = {
  mourning: 'bg-[#F3F4F6] border-[#111827]/35 text-[#111827] hover:bg-[#E5E7EB]',
  celebration: 'bg-[#FEF2F2] border-[#991B1B]/35 text-[#991B1B] hover:bg-[#FEE2E2]',
};

const GROUP_BADGE_STYLES: Record<OccasionGroup, string> = {
  mourning: 'bg-[#111827]/8 border-[#111827]/25 text-[#111827]',
  celebration: 'bg-[#991B1B]/10 border-[#991B1B]/30 text-[#991B1B]',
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
  const fill = group === 'mourning' ? '#111827' : '#991B1B';
  const stroke = onDarkBg ? '#FAF7F0' : undefined;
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
        strokeWidth={onDarkBg ? 2 : undefined}
      />
    </svg>
  );
}

export function CalendarView({
  events,
  categories,
  inteqalAnnouncements = [],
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
  onSelectInteqal,
  onSelectInteqalById,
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
  const [calendarOccasionTab, setCalendarOccasionTab] = useState<OccasionGroup>('mourning');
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
      (ev) => isEventPubliclyActive(ev, nowMs) && isEventWithinRadius(ev, userLocation, radiusKm)
    );
  }, [events, userLocation, radiusKm, nowMs]);

  const activeInteqal = useMemo(
    () => inteqalAnnouncements.filter((item) => isInteqalPubliclyActive(item)),
    [inteqalAnnouncements]
  );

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

  const selectedDayAllInteqal = useMemo(() => {
    return activeInteqal.filter((item) => item.burialDate === selectedDate);
  }, [activeInteqal, selectedDate]);

  const presentDayCategoryIds = useMemo(() => {
    const ids = new Set<string>();
    for (const ev of selectedDayAllEvents) {
      if (ev.categoryId) ids.add(ev.categoryId);
    }
    if (selectedDayAllInteqal.length > 0) ids.add('cat_intaqal');
    return ids;
  }, [selectedDayAllEvents, selectedDayAllInteqal]);

  const effectiveDayCategoryFilter =
    categoryFilter !== 'all' && presentDayCategoryIds.has(categoryFilter)
      ? categoryFilter
      : 'all';

  const selectedDayEvents = useMemo(() => {
    if (effectiveDayCategoryFilter === 'all') return selectedDayAllEvents;
    return selectedDayAllEvents.filter((ev) => ev.categoryId === effectiveDayCategoryFilter);
  }, [selectedDayAllEvents, effectiveDayCategoryFilter]);

  const selectedDayInteqal = useMemo(() => {
    if (effectiveDayCategoryFilter !== 'all' && effectiveDayCategoryFilter !== 'cat_intaqal') {
      return [];
    }
    return selectedDayAllInteqal;
  }, [selectedDayAllInteqal, effectiveDayCategoryFilter]);

  const allUpcomingOccasions = useMemo(() => {
    return getUpcomingShiaOccasions(
      todayStr,
      hijriTimeline,
      48,
      365,
      mergedOccasions
    );
  }, [todayStr, hijriTimeline, mergedOccasions]);

  const calendarTabOccasions = useMemo(() => {
    return allUpcomingOccasions
      .filter((o) => getOccasionGroup(o) === calendarOccasionTab)
      .slice(0, 8);
  }, [allUpcomingOccasions, calendarOccasionTab]);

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
    <div className="space-y-6">
      {/* Main Combined Calendar Grid + Inline Full-Page Date Details */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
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
          className="lg:col-span-7 bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-3 sm:p-5 space-y-3.5 touch-pan-y select-none min-w-0"
        >
          {/* Calendar Month Header: English left, Urdu Script Hijri right in 2 full non-clipped lines */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 shrink-0">
              <h2 className="text-lg sm:text-xl font-bold text-[#263238] leading-tight">
                {monthTitle}
              </h2>
              <p className="text-[0.6875rem] text-[#4E5B61] mt-0.5">
                {t.calendar.swipeHint}
              </p>
            </div>

            {showHijri && spannedHijriMonths.length > 0 && (
              <div
                dir="rtl"
                lang="ur"
                className="font-urdu text-right text-sm sm:text-base font-bold text-[#075B45] leading-[2.25] py-1 min-w-0 max-w-[62%] break-words overflow-visible"
              >
                {spannedHijriMonths.length === 1 ? (
                  <>
                    <div className="whitespace-normal">
                      {URDU_SCRIPT_MONTH_NAMES[spannedHijriMonths[0].hijriMonth]}
                    </div>
                    <div className="text-xs sm:text-sm text-[#755718] whitespace-normal">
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
                        <div className="text-xs sm:text-sm text-[#755718] whitespace-normal">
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
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#BD984B]/20">
            <button
              type="button"
              onClick={() => jumpToGregorianDate(todayStr)}
              className={`px-3 py-1.5 min-h-[38px] rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                selectedDate === todayStr && isViewingTodayMonth
                  ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45]'
                  : 'bg-[#FAF7F0] text-[#075B45] border-[#075B45]/40 hover:bg-[#075B45]/10'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>{t.calendar.aajButton}</span>
            </button>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowHijri(!showHijri)}
                aria-pressed={showHijri}
                className={`px-2.5 py-1.5 min-h-[38px] rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  showHijri
                    ? 'bg-[#075B45]/10 text-[#075B45] border-[#075B45]/35'
                    : 'bg-[#FAF7F0] text-[#4E5B61] border-[#BD984B]/35'
                }`}
              >
                {showHijri ? <Eye className="w-3.5 h-3.5 shrink-0" /> : <EyeOff className="w-3.5 h-3.5 shrink-0" />}
                <span>{showHijri ? t.calendar.hijriOn : t.calendar.hijriOff}</span>
              </button>

              {showHijri && (
                <div className="inline-flex rounded-lg border border-[#BD984B]/40 bg-[#FAF7F0] p-0.5">
                  <button
                    type="button"
                    onClick={() => setDigitMode('urdu')}
                    className={`px-2.5 py-1 min-h-[34px] rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                      digitMode === 'urdu'
                        ? 'bg-[#075B45] text-[#FAF7F0]'
                        : 'text-[#4E5B61] hover:text-[#263238]'
                    }`}
                  >
                    {t.calendar.digitsUrdu}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDigitMode('english')}
                    className={`px-2.5 py-1 min-h-[34px] rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                      digitMode === 'english'
                        ? 'bg-[#075B45] text-[#FAF7F0]'
                        : 'text-[#4E5B61] hover:text-[#263238]'
                    }`}
                  >
                    {t.calendar.digitsEnglish}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 text-center text-[0.75rem] font-semibold text-[#4E5B61] border-b border-[#BD984B]/25 pb-1.5">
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
                'bg-[#FAF7F0]/75 border-[#BD984B]/20 hover:border-[#BD984B]/60 hover:bg-[#FFFDF8] text-[#263238]';

              if (isSelected) {
                cellSurfaceClass =
                  'bg-[#075B45] text-[#FAF7F0] border-[#075B45] shadow-sm ring-2 ring-[#075B45]/25';
              } else if (isToday) {
                cellSurfaceClass =
                  'bg-[#075B45]/12 text-[#075B45] border-[#075B45] ring-2 ring-[#075B45]/30';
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
                      className={`text-[1rem] sm:text-[1.125rem] font-bold leading-none ${
                        isSelected
                          ? 'text-[#FAF7F0]'
                          : isToday
                          ? 'text-[#075B45]'
                          : 'text-[#263238]'
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                  </div>

                  {/* Middle row: Smaller Hijri Day Underneath (>=11px, scales with Text Size setting) */}
                  {showHijri && hijri && (
                    <div className="w-full text-center leading-none my-0.5 min-w-0">
                      <span
                        lang={digitMode === 'urdu' ? 'ur' : undefined}
                        className={`inline-block leading-none ${
                          digitMode === 'urdu'
                            ? 'text-[0.75rem] sm:text-[0.8125rem] font-medium'
                            : 'text-[0.6875rem] sm:text-[0.75rem] font-medium'
                        } ${
                          isSelected
                            ? 'text-[#FAF7F0]/90'
                            : primaryGroup
                            ? 'opacity-90'
                            : 'text-[#4E5B61]'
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

          {/* Compact 2-Item Legend + 2 Occasion Group Tabs (Mourning / Celebration) Below Calendar */}
          <div className="pt-3 border-t border-[#BD984B]/25 space-y-3">
            <div
              aria-label="Calendar indicator legend"
              className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-[#263238]"
            >
              <span className="inline-flex items-center gap-1.5">
                <OccasionRhombusSvg group="mourning" className="w-2.5 h-2.5 shrink-0" />
                <span>{getOccasionGroupLabel('mourning', lang)}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <OccasionRhombusSvg group="celebration" className="w-2.5 h-2.5 shrink-0" />
                <span>{getOccasionGroupLabel('celebration', lang)}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div
                role="tablist"
                aria-label="Calendar occasion types"
                className="inline-flex items-center gap-1.5"
              >
                {(['mourning', 'celebration'] as OccasionGroup[]).map((group) => {
                  const active = calendarOccasionTab === group;
                  return (
                    <button
                      key={group}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setCalendarOccasionTab(group)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        active
                          ? group === 'mourning'
                            ? 'bg-[#111827] text-[#FAF7F0] border-[#111827]'
                            : 'bg-[#991B1B] text-[#FAF7F0] border-[#991B1B]'
                          : 'bg-[#FAF7F0] text-[#263238] border-[#BD984B]/40 hover:bg-[#F2ECE0]'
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
            </div>

            {calendarTabOccasions.length > 0 && (
              <div className="space-y-2 max-h-[290px] overflow-y-auto pr-0.5">
                {calendarTabOccasions.map((occ) => {
                  const group = getOccasionGroup(occ);
                  const isSelectedOcc = occ.gregorianDate === selectedDate;
                  return (
                    <button
                      key={`below_${occ.id}_${occ.gregorianDate}`}
                      type="button"
                      onClick={() => jumpToGregorianDate(occ.gregorianDate)}
                      className={`w-full text-left rounded-xl border p-2.5 sm:p-3 transition-colors cursor-pointer flex items-start justify-between gap-2.5 ${
                        isSelectedOcc
                          ? 'border-[#075B45] bg-[#075B45]/6 ring-1 ring-[#075B45]/40'
                          : 'border-[#BD984B]/30 bg-[#FAF7F0] hover:border-[#075B45]/50 hover:bg-[#FFFDF8]'
                      }`}
                    >
                      <div className="min-w-0 space-y-1 flex-1">
                        <div className="flex items-start gap-1.5 text-xs sm:text-sm font-bold text-[#263238] leading-snug">
                          <OccasionRhombusSvg
                            group={group}
                            className="w-2.5 h-2.5 shrink-0 mt-1"
                          />
                          <span
                            className={`break-words ${
                              lang !== 'ur' && containsArabicScript(getOccasionLocalizedTitle(occ, lang))
                                ? 'font-arabic text-[1rem] sm:text-[1.0625rem] leading-[1.8] font-medium'
                                : ''
                            }`}
                          >
                            {getOccasionLocalizedTitle(occ, lang)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.6875rem] text-[#4E5B61] pl-4">
                          <span className="font-semibold text-[#075B45]">
                            {formatHijriNumber(occ.hijriDay)} {getHijriMonthLabel(occ.hijriMonth, lang)}{' '}
                            {formatHijriNumber(occ.hijriDateInfo.hijriYear)} AH
                          </span>
                          <span>·</span>
                          <span className="tabular-nums">
                            {formatReadableDate(occ.gregorianDate, lang)}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Selected Date Full-Page Details Panel (Inline inside main page) */}
        <div className="lg:col-span-5 space-y-4 min-w-0">
          {/* Gregorian + Indian Shia Hijri Header Card for Selected Day */}
          <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0 w-full">
                <div className="text-xs font-semibold uppercase tracking-wide text-[#755718]">
                  {selectedDate === todayStr ? t.calendar.today : 'Selected Date'}
                </div>
                <h2 className="text-lg font-bold text-[#263238] mt-0.5 break-words">
                  {formatReadableDate(selectedDate, lang)}
                </h2>
                {showHijri && selectedDateHijri && (
                  <div className="mt-1.5 space-y-0.5">
                    <div
                      dir="rtl"
                      lang="ur"
                      className="font-urdu text-base sm:text-lg font-bold text-[#075B45] text-right leading-[2.1] py-0.5"
                    >
                      {formatHijriNumber(selectedDateHijri.hijriDay)}{' '}
                      {URDU_SCRIPT_MONTH_NAMES[selectedDateHijri.hijriMonth]}{' '}
                      {formatHijriNumber(selectedDateHijri.hijriYear)} {digitMode === 'urdu' ? 'ھ' : 'AH'}
                    </div>
                    <div className="text-xs font-medium text-[#4E5B61]">
                      {selectedDateHijri.hijriDay} {getHijriMonthLabel(selectedDateHijri.hijriMonth, lang)}{' '}
                      {selectedDateHijri.hijriYear} AH
                    </div>
                  </div>
                )}
              </div>
            </div>

            {showHijri && selectedDateHijri && (() => {
              const adj = selectedDateHijri.adjustmentDays ?? 0;
              const adjLabel = adj === 0 ? 'Standard' : adj > 0 ? `+${adj} Day` : `${adj} Day`;
              return (
                <div className="rounded-xl bg-[#FAF7F0] border border-[#BD984B]/30 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => setMoonDetailsOpen((prev) => !prev)}
                    aria-expanded={moonDetailsOpen}
                    className="w-full min-h-[40px] px-3 py-2 flex items-center justify-between gap-2 text-left text-xs font-semibold text-[#263238] hover:bg-[#F4EFE2]/70 cursor-pointer transition-colors"
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Moon className="w-3.5 h-3.5 text-[#BD984B] shrink-0" />
                      <span className="truncate">
                        India Moon-Sighting: <span className="text-[#075B45]">{adjLabel}</span>
                      </span>
                    </span>
                    {moonDetailsOpen ? (
                      <ChevronUp className="w-4 h-4 text-[#4E5B61] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#4E5B61] shrink-0" />
                    )}
                  </button>

                  {moonDetailsOpen && (
                    <div className="px-3 pb-3 pt-2 border-t border-[#BD984B]/20 space-y-1.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[#4E5B61]">
                        <span>Adjustment:</span>
                        <span className="font-semibold text-[#263238] tabular-nums">
                          {adj === 0 ? 'Standard (0 days)' : `${adj > 0 ? `+${adj}` : adj} day`}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[#4E5B61]">
                        <span>{t.calendar.moonSightingSource}:</span>
                        <span className="font-semibold text-[#263238]">
                          {selectedDateHijri.monthLengthDays}-{t.calendar.monthLengthDays} ·{' '}
                          {selectedDateHijri.status === 'confirmed' ? 'Confirmed' : 'Estimated'}
                        </span>
                      </div>
                      <div className="text-[#263238] font-medium break-words">
                        {selectedDateHijri.sourceLabel}
                      </div>
                      <div className="text-[#075B45] font-medium pt-1.5 border-t border-[#BD984B]/20 break-words">
                        {selectedDateHijri.notes
                          ? `Note: ${selectedDateHijri.notes}`
                          : 'Note: Koi alag moon-sighting note darj nahi hai.'}
                      </div>
                      {isAdmin && onOpenAdminCalendar && (
                        <button
                          type="button"
                          data-compact-icon="true"
                          onClick={onOpenAdminCalendar}
                          className="text-xs font-semibold text-[#075B45] hover:underline cursor-pointer pt-0.5"
                        >
                          Edit Moon-Sighting Adjustment
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>

          {/* Shia Religious Occasions for Selected Date (hidden when none) */}
          {selectedDayOccasions.length > 0 && (
            <div className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-4 sm:p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm sm:text-base font-bold text-[#075B45] flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-[#BD984B] shrink-0" />
                  <span>{t.calendar.religiousOccasions}</span>
                </h3>
                <span className="text-xs font-medium text-[#4E5B61] tabular-nums">
                  {selectedDayOccasions.length}
                </span>
              </div>

              <div className="space-y-3">
                {selectedDayOccasions.map((occ) => {
                  const group = getOccasionGroup(occ);
                  return (
                    <article
                      key={occ.id}
                      className="rounded-xl border border-[#BD984B]/35 bg-[#FAF7F0] p-3.5 sm:p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[0.6875rem] font-semibold border ${GROUP_BADGE_STYLES[group]}`}
                        >
                          <OccasionRhombusSvg group={group} className="w-2.5 h-2.5 shrink-0" />
                          <span>{getOccasionCategoryLabel(occ.category, lang)}</span>
                        </span>
                        <span className="text-[0.6875rem] font-semibold text-[#4E5B61] tabular-nums">
                          {formatHijriNumber(occ.hijriDay)}
                          {occ.endDay ? `–${formatHijriNumber(occ.endDay)}` : ''}{' '}
                          {getHijriMonthLabel(occ.hijriMonth, lang)}
                        </span>
                      </div>
                      <h4 className="text-sm sm:text-base font-bold text-[#263238] leading-snug break-words flex items-start gap-1.5">
                        <OccasionRhombusSvg group={group} className="w-2.5 h-2.5 shrink-0 mt-1.5" />
                        <span
                          className={
                            lang !== 'ur' && containsArabicScript(getOccasionLocalizedTitle(occ, lang))
                              ? 'font-arabic text-[1rem] sm:text-[1.125rem] leading-[1.8] font-medium'
                              : undefined
                          }
                        >
                          {getOccasionLocalizedTitle(occ, lang)}
                        </span>
                      </h4>
                      {occ.titleUr && lang !== 'ur' && (
                        <div
                          dir="rtl"
                          lang="ur"
                          className="font-urdu text-xs sm:text-sm font-semibold text-[#075B45] text-right"
                        >
                          {occ.titleUr}
                        </div>
                      )}
                      <p
                        className={`text-xs sm:text-sm text-[#263238]/90 leading-relaxed break-words ${
                          containsArabicScript(occ.shortDescription)
                            ? 'font-arabic text-[1rem] leading-[1.8] font-medium'
                            : ''
                        }`}
                      >
                        {occ.shortDescription}
                      </p>
                      {occ.historicalNote && (
                        <div className="pt-2 border-t border-[#BD984B]/25">
                          <div className="text-[0.6875rem] font-semibold uppercase tracking-wide text-[#755718] mb-1">
                            {t.calendar.historicalSignificance}
                          </div>
                          <p
                            className={`text-xs text-[#4E5B61] leading-relaxed break-words ${
                              containsArabicScript(occ.historicalNote)
                                ? 'font-arabic text-[1rem] leading-[1.8] font-medium'
                                : ''
                            }`}
                          >
                            {occ.historicalNote}
                          </p>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* Local Community Events & Inteqal Announcements on Selected Date (hidden when none) */}
          {selectedDayAllEvents.length + selectedDayAllInteqal.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 px-1">
                <h3 className="text-sm sm:text-base font-semibold text-[#075B45] flex items-center gap-2 min-w-0">
                  <CalendarDays className="w-4 h-4 text-[#075B45] shrink-0" />
                  <span className="break-words">
                    {t.calendar.eventsOnDate} {formatReadableDate(selectedDate, lang)}
                  </span>
                </h3>
                <span className="text-xs font-medium text-[#4E5B61] tabular-nums shrink-0">
                  {selectedDayEvents.length + selectedDayInteqal.length}
                </span>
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
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                      effectiveDayCategoryFilter === 'all'
                        ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45]'
                        : 'bg-[#FFFDF8] text-[#263238] border-[#BD984B]/35 hover:border-[#075B45]/50'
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
                          className={`min-h-[36px] px-3 py-1.5 rounded-xl border inline-flex items-center gap-1.5 text-xs font-medium shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                            active
                              ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45]'
                              : 'bg-[#FFFDF8] text-[#263238] border-[#BD984B]/35 hover:border-[#075B45]/50'
                          }`}
                        >
                          <span
                            className="w-5 h-5 rounded-md flex items-center justify-center text-[#FAF7F0] shrink-0"
                            style={{ backgroundColor: cat.colorHex || '#075B45' }}
                          >
                            <CategoryIcon iconName={cat.iconName} className="w-3 h-3" />
                          </span>
                          <span>{getCategoryLabel(cat, lang)}</span>
                        </button>
                      );
                    })}
                </div>
              )}

              <div className="space-y-3">
                {selectedDayInteqal.map((item) => (
                  <InteqalCard
                    key={item.id}
                    item={item}
                    lang={lang}
                    hijriMonthStarts={hijriMonthStarts}
                    currentUid={currentUid}
                    onOpenContactRequest={onOpenContactRequest}
                    onSelect={(selected) => onSelectInteqal?.(selected)}
                  />
                ))}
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
                    onSelectInteqalById={onSelectInteqalById}
                    compact
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Upcoming Shia Religious Occasions Section (Unified PeekCarousel, no duplicate View All) */}
      {filteredAllOccasions.length > 0 && (
        <section className="bg-[#FFFDF8] rounded-2xl border border-[#BD984B]/40 shadow-[0_2px_12px_-4px_rgba(7,91,69,0.08)] p-4 sm:p-6">
          <PeekCarousel
            items={filteredAllOccasions}
            itemKey={(occ) => `${occ.id}_${occ.gregorianDate}`}
            ariaLabel={t.calendar.upcomingOccasions}
            cardWidth="86%"
            gap={12}
            title={
              <h2 className="text-base sm:text-lg font-bold text-[#075B45] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#075B45] shrink-0" />
                <span>{t.calendar.upcomingOccasions}</span>
              </h2>
            }
            headingSubtitle={
              <p className="text-xs text-[#4E5B61]">
                Tap karke date dekhein
              </p>
            }
            headingExtra={
              <div
                role="tablist"
                aria-label="Filter upcoming occasions"
                className="flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full pb-0.5"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={upcomingOccasionFilter === 'all'}
                  onClick={() => setUpcomingOccasionFilter('all')}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                    upcomingOccasionFilter === 'all'
                      ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45]'
                      : 'bg-[#FAF7F0] text-[#263238] border-[#BD984B]/40 hover:bg-[#F2ECE0]'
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
                      className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? group === 'mourning'
                            ? 'bg-[#111827] text-[#FAF7F0] border-[#111827]'
                            : 'bg-[#991B1B] text-[#FAF7F0] border-[#991B1B]'
                          : 'bg-[#FAF7F0] text-[#263238] border-[#BD984B]/40 hover:bg-[#F2ECE0]'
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
                  className={`w-full h-full flex flex-col justify-between text-left rounded-xl border p-4 space-y-2.5 transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#075B45] bg-[#075B45]/5 ring-1 ring-[#075B45]'
                      : 'border-[#BD984B]/35 bg-[#FAF7F0] hover:border-[#075B45]/60 hover:bg-[#FFFDF8]'
                  }`}
                >
                  <div className="space-y-2 w-full">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[0.6875rem] font-semibold border ${GROUP_BADGE_STYLES[group]}`}
                      >
                        <OccasionRhombusSvg group={group} className="w-2.5 h-2.5 shrink-0" />
                        <span>{getOccasionGroupLabel(group, lang)}</span>
                      </span>
                    </div>
                    <div className="text-sm font-bold text-[#263238] leading-snug whitespace-normal break-words flex items-start gap-1.5">
                      <OccasionRhombusSvg group={group} className="w-2.5 h-2.5 shrink-0 mt-1.5" />
                      <span
                        className={
                          lang !== 'ur' && containsArabicScript(getOccasionLocalizedTitle(occ, lang))
                            ? 'font-arabic text-[1rem] sm:text-[1.0625rem] leading-[1.8] font-medium'
                            : undefined
                        }
                      >
                        {getOccasionLocalizedTitle(occ, lang)}
                      </span>
                    </div>
                  </div>
                  <div className="space-y-0.5 pt-1 border-t border-[#BD984B]/20 w-full">
                    <div className="text-xs font-semibold text-[#075B45] whitespace-normal break-words">
                      {formatHijriNumber(occ.hijriDay)} {getHijriMonthLabel(occ.hijriMonth, lang)}{' '}
                      {formatHijriNumber(occ.hijriDateInfo.hijriYear)} AH
                    </div>
                    <div className="text-xs text-[#4E5B61] tabular-nums">
                      {formatReadableDate(occ.gregorianDate, lang)}
                    </div>
                  </div>
                </button>
              );
            }}
          />
        </section>
      )}
    </div>
  );
}

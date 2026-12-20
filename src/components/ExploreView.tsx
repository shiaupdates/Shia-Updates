import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  History,
  Loader2,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AttendanceStatus,
  AudienceFilter,
  CityItem,
  CommunityEvent,
  EventCategory,
  HijriMonthStartRecord,
  InteqalAnnouncement,
  LanguageCode,
  UserGeoLocation,
} from '../types';
import { INITIAL_CITIES, resolveCategorySubcategories } from '../data/seedData';
import { TRANSLATIONS } from '../i18n/translations';
import { getCategoryLabel, getTodayDateStr } from '../utils/formatters';
import {
  buildSearchSuggestions,
  extractUniqueAreas,
  filterInteqalForSearch,
  filterPublicApprovedEvents,
  isFatehaEvent,
  matchesDateRange,
  matchesEventSearchQuery,
  matchesInteqalDateRange,
  matchesInteqalSearchQuery,
  matchesTimeScope,
  normalizeSearchText,
  sortSearchEvents,
  type SearchFilterDateMode,
  type SearchTimeScope,
} from '../utils/eventSearch';
import { CategoryIcon } from './CategoryIcon';
import type { ContactRequestTarget } from './ContactRequestModal';
import { PeekCarousel } from './PeekCarousel';
import { SearchResultCard } from './SearchResultCard';
import { ESAL_E_SAWAB_CATEGORY_ID } from '../utils/categoryMigration';

const RECENT_SEARCHES_KEY = 'shia_updates_recent_searches';
const MAX_RECENT_SEARCHES = 6;
const PAGE_BATCH_SIZE = 12;

type UnifiedSearchResult =
  | { kind: 'event'; sortKey: string; event: CommunityEvent }
  | { kind: 'inteqal'; sortKey: string; item: InteqalAnnouncement };

interface ExploreViewProps {
  events: CommunityEvent[];
  categories: EventCategory[];
  cities?: CityItem[];
  inteqalAnnouncements?: InteqalAnnouncement[];
  hijriMonthStarts?: HijriMonthStartRecord[];
  lang: LanguageCode;
  userLocation: UserGeoLocation;
  isLoadingEvents?: boolean;
  initialCategoryId?: string;
  categoryFilter?: string;
  onCategoryFilterChange?: (catId: string) => void;
  userAttendanceMap: Record<string, AttendanceStatus>;
  currentUid?: string | null;
  onOpenContactRequest?: (target: ContactRequestTarget) => void;
  recentPublishedInteqalRef?: string | null;
  onDismissPublishedBanner?: () => void;
  onSelectEvent: (ev: CommunityEvent) => void;
  onSelectInteqal?: (item: InteqalAnnouncement) => void;
  onSelectInteqalById?: (inteqalId: string) => void;
}

function loadRecentSearches(): string[] {
  try {
    const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      .slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function saveRecentSearches(items: string[]): void {
  try {
    window.localStorage.setItem(
      RECENT_SEARCHES_KEY,
      JSON.stringify(items.slice(0, MAX_RECENT_SEARCHES))
    );
  } catch {
    // Ignore storage write errors
  }
}

export function ExploreView({
  events,
  categories,
  cities = INITIAL_CITIES,
  inteqalAnnouncements = [],
  hijriMonthStarts = [],
  lang,
  userLocation: _userLocation,
  isLoadingEvents = false,
  initialCategoryId = 'all',
  categoryFilter: controlledCategoryFilter,
  onCategoryFilterChange,
  userAttendanceMap: _userAttendanceMap,
  currentUid,
  onOpenContactRequest,
  recentPublishedInteqalRef,
  onDismissPublishedBanner,
  onSelectEvent,
  onSelectInteqal,
  onSelectInteqalById,
}: ExploreViewProps) {
  const t = TRANSLATIONS[lang];
  const todayStr = getTodayDateStr();
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowMs(Date.now());
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const [uncontrolledCategoryFilter, setUncontrolledCategoryFilter] =
    useState<string>(initialCategoryId);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchFocused, setSearchFocused] = useState<boolean>(false);
  const [recentSearches, setRecentSearches] = useState<string[]>(() => loadRecentSearches());

  const [timeScope, setTimeScope] = useState<SearchTimeScope>('upcoming');
  const [customDateMode, setCustomDateMode] = useState<boolean>(false);
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  const [subcategoryFilter, setSubcategoryFilter] = useState<string>('');
  const [cityFilter, setCityFilter] = useState<string>('all');
  const [areaFilter, setAreaFilter] = useState<string>('');
  const [audienceFilter, setAudienceFilter] = useState<AudienceFilter>('all');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_BATCH_SIZE);

  // Filters Bottom Sheet Draft State
  const [showFiltersModal, setShowFiltersModal] = useState<boolean>(false);
  const [draftCategory, setDraftCategory] = useState<string>('all');
  const [draftSubcategory, setDraftSubcategory] = useState<string>('');
  const [draftDateMode, setDraftDateMode] = useState<SearchFilterDateMode>('upcoming');
  const [draftDateFrom, setDraftDateFrom] = useState<string>('');
  const [draftDateTo, setDraftDateTo] = useState<string>('');
  const [draftCity, setDraftCity] = useState<string>('all');
  const [draftArea, setDraftArea] = useState<string>('');
  const [draftAudience, setDraftAudience] = useState<AudienceFilter>('all');

  const searchBoxRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setUncontrolledCategoryFilter(initialCategoryId);
  }, [initialCategoryId]);

  const categoryFilter = controlledCategoryFilter ?? uncontrolledCategoryFilter;

  const updateCategoryFilter = (nextCat: string) => {
    if (nextCat !== categoryFilter) {
      setSubcategoryFilter('');
    }
    if (onCategoryFilterChange) {
      onCategoryFilterChange(nextCat);
    } else {
      setUncontrolledCategoryFilter(nextCat);
    }
  };

  useEffect(() => {
    setSubcategoryFilter('');
  }, [categoryFilter]);

  useEffect(() => {
    setVisibleCount(PAGE_BATCH_SIZE);
  }, [
    searchQuery,
    timeScope,
    customDateMode,
    dateFrom,
    dateTo,
    categoryFilter,
    subcategoryFilter,
    cityFilter,
    areaFilter,
    audienceFilter,
  ]);

  useEffect(() => {
    const handleOutsideClick = (event: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(event.target as Node)) {
        setSearchFocused(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const activeCategories = useMemo(
    () =>
      [...categories]
        .filter((c) => c.isActive)
        .sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999)),
    [categories]
  );

  const quickFilterChips = useMemo(
    () => [
      {
        id: 'all',
        label: t.explore.allCategories,
        iconName: undefined as string | undefined,
        isMourningCat: false,
      },
      ...activeCategories.map((cat) => ({
        id: cat.id,
        label: getCategoryLabel(cat, lang),
        iconName: cat.iconName,
        isMourningCat:
          cat.id === 'cat_intaqal' ||
          cat.id === ESAL_E_SAWAB_CATEGORY_ID ||
          cat.id === 'cat_fateha',
      })),
    ],
    [activeCategories, lang, t.explore.allCategories]
  );

  const categoryMap = useMemo(() => {
    const m: Record<string, EventCategory> = {};
    for (const c of categories) m[c.id] = c;
    return m;
  }, [categories]);

  const draftCategoryObj = draftCategory !== 'all' ? categoryMap[draftCategory] : undefined;
  const draftSubcategories = useMemo(() => {
    if (!draftCategoryObj) return [];
    return resolveCategorySubcategories(draftCategoryObj).filter((s) => s.isActive);
  }, [draftCategoryObj]);

  const activeCategoryObj = categoryFilter !== 'all' ? categoryMap[categoryFilter] : undefined;
  const activeCategorySubcategories = useMemo(() => {
    if (!activeCategoryObj) return [];
    return resolveCategorySubcategories(activeCategoryObj).filter((s) => s.isActive);
  }, [activeCategoryObj]);

  const sortedCityOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const c of cities) {
      if (c.isActive === false) continue;
      const clean = c.name.trim();
      if (!clean) continue;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(clean);
      }
    }
    return list.sort((a, b) => a.localeCompare(b));
  }, [cities]);

  // Approved and published events only (not ended)
  const publicApprovedEvents = useMemo(
    () => filterPublicApprovedEvents(events, nowMs),
    [events, nowMs]
  );

  const hasCustomDateRange = customDateMode && Boolean(dateFrom.trim() || dateTo.trim());

  const dateScopedEvents = useMemo(() => {
    const scoped = publicApprovedEvents.filter((ev) =>
      hasCustomDateRange
        ? matchesDateRange(ev, dateFrom, dateTo, nowMs)
        : matchesTimeScope(ev, timeScope, todayStr, nowMs)
    );
    return sortSearchEvents(scoped, hasCustomDateRange ? 'upcoming' : timeScope, todayStr);
  }, [publicApprovedEvents, hasCustomDateRange, dateFrom, dateTo, timeScope, todayStr, nowMs]);

  const dateScopedInteqal = useMemo(() => {
    const base = filterInteqalForSearch(
      inteqalAnnouncements,
      timeScope,
      todayStr,
      hasCustomDateRange
    );
    if (!hasCustomDateRange) return base;
    return base.filter((item) => matchesInteqalDateRange(item, dateFrom, dateTo));
  }, [inteqalAnnouncements, timeScope, todayStr, hasCustomDateRange, dateFrom, dateTo]);

  const areaSuggestions = useMemo(
    () => extractUniqueAreas(publicApprovedEvents, dateScopedInteqal, draftCity),
    [publicApprovedEvents, dateScopedInteqal, draftCity]
  );

  const liveSuggestions = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return buildSearchSuggestions(
      publicApprovedEvents,
      dateScopedInteqal,
      activeCategories,
      searchQuery,
      lang,
      6
    );
  }, [publicApprovedEvents, dateScopedInteqal, activeCategories, searchQuery, lang]);

  const recordRecentSearch = (rawTerm: string) => {
    const clean = rawTerm.trim();
    if (clean.length < 2) return;
    setRecentSearches((prev) => {
      const next = [
        clean,
        ...prev.filter((item) => item.toLowerCase() !== clean.toLowerCase()),
      ].slice(0, MAX_RECENT_SEARCHES);
      saveRecentSearches(next);
      return next;
    });
  };

  const handleClearHistory = () => {
    setRecentSearches([]);
    try {
      window.localStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch {
      // Ignore storage error
    }
  };

  const handleOpenFilters = () => {
    setDraftCategory(categoryFilter);
    setDraftSubcategory(subcategoryFilter);
    setDraftDateMode(hasCustomDateRange ? 'custom' : timeScope);
    setDraftDateFrom(dateFrom);
    setDraftDateTo(dateTo);
    setDraftCity(cityFilter);
    setDraftArea(areaFilter);
    setDraftAudience(audienceFilter);
    setShowFiltersModal(true);
  };

  const handleApplyDraftFilters = () => {
    if (draftCategory !== categoryFilter) {
      updateCategoryFilter(draftCategory);
    }
    setSubcategoryFilter(draftSubcategory);

    if (draftDateMode === 'custom' && (draftDateFrom || draftDateTo)) {
      const normalizedFrom = draftDateFrom;
      const normalizedTo =
        draftDateFrom && draftDateTo && draftDateTo < draftDateFrom
          ? draftDateFrom
          : draftDateTo;
      setCustomDateMode(true);
      setDateFrom(normalizedFrom);
      setDateTo(normalizedTo);
    } else {
      setCustomDateMode(false);
      setDateFrom('');
      setDateTo('');
      setTimeScope(draftDateMode === 'custom' ? 'upcoming' : draftDateMode);
    }

    setCityFilter(draftCity);
    setAreaFilter(draftArea.trim());
    setAudienceFilter(draftAudience);
    setShowFiltersModal(false);
  };

  const handleClearModalDraftFilters = () => {
    setDraftCategory('all');
    setDraftSubcategory('');
    setDraftDateMode('upcoming');
    setDraftDateFrom('');
    setDraftDateTo('');
    setDraftCity('all');
    setDraftArea('');
    setDraftAudience('all');
  };

  const handleClearAllFilters = () => {
    setSearchQuery('');
    updateCategoryFilter('all');
    setSubcategoryFilter('');
    setCustomDateMode(false);
    setDateFrom('');
    setDateTo('');
    setTimeScope('upcoming');
    setCityFilter('all');
    setAreaFilter('');
    setAudienceFilter('all');
  };

  const filteredEvents = useMemo(() => {
    const areaNorm = normalizeSearchText(areaFilter);
    const subNorm = normalizeSearchText(subcategoryFilter);
    const cityNorm = cityFilter !== 'all' ? cityFilter.trim().toLowerCase() : '';

    return dateScopedEvents.filter((ev) => {
      if (categoryFilter !== 'all') {
        if (categoryFilter === ESAL_E_SAWAB_CATEGORY_ID || categoryFilter === 'cat_fateha') {
          if (!isFatehaEvent(ev)) return false;
        } else if (ev.categoryId !== categoryFilter) {
          return false;
        }
      }
      if (subNorm && normalizeSearchText(ev.subcategory) !== subNorm) return false;
      if (cityNorm && ev.city.trim().toLowerCase() !== cityNorm) return false;
      if (areaNorm) {
        const areaText = normalizeSearchText(`${ev.venueName || ''} ${ev.address || ''}`);
        if (!areaText.includes(areaNorm)) return false;
      }
      if (audienceFilter !== 'all' && !isFatehaEvent(ev) && ev.audienceType !== audienceFilter) {
        return false;
      }
      if (
        searchQuery.trim() &&
        !matchesEventSearchQuery(ev, categoryMap[ev.categoryId], searchQuery, lang)
      ) {
        return false;
      }
      return true;
    });
  }, [
    dateScopedEvents,
    categoryFilter,
    subcategoryFilter,
    cityFilter,
    areaFilter,
    audienceFilter,
    searchQuery,
    categoryMap,
    lang,
  ]);

  const filteredInteqal = useMemo(() => {
    if (categoryFilter !== 'all' && categoryFilter !== 'cat_intaqal') return [];
    if (subcategoryFilter) return [];

    const areaNorm = normalizeSearchText(areaFilter);
    const cityNorm = cityFilter !== 'all' ? cityFilter.trim().toLowerCase() : '';

    return dateScopedInteqal.filter((item) => {
      if (cityNorm && item.city.trim().toLowerCase() !== cityNorm) return false;
      if (areaNorm) {
        const areaText = normalizeSearchText(
          `${item.graveyardName || ''} ${item.graveyardLocation || ''}`
        );
        if (!areaText.includes(areaNorm)) return false;
      }
      if (
        searchQuery.trim() &&
        !matchesInteqalSearchQuery(item, categoryMap['cat_intaqal'], searchQuery)
      ) {
        return false;
      }
      return true;
    });
  }, [
    dateScopedInteqal,
    categoryFilter,
    subcategoryFilter,
    cityFilter,
    areaFilter,
    searchQuery,
    categoryMap,
  ]);

  const combinedResults: UnifiedSearchResult[] = useMemo(() => {
    const sortedInteqal = [...filteredInteqal].sort((a, b) => {
      const urgentDiff = (b.isUrgent ? 1 : 0) - (a.isUrgent ? 1 : 0);
      if (urgentDiff !== 0) return urgentDiff;
      return `${b.burialDate} ${b.burialTime || ''}`.localeCompare(
        `${a.burialDate} ${a.burialTime || ''}`
      );
    });
    if (categoryFilter === 'cat_intaqal') {
      return [
        ...sortedInteqal.map((item) => ({
          kind: 'inteqal' as const,
          sortKey: `${item.burialDate} ${item.burialTime || ''}`,
          item,
        })),
        ...filteredEvents.map((event) => ({
          kind: 'event' as const,
          sortKey: `${event.eventDate} ${event.startTime || ''}`,
          event,
        })),
      ];
    }

    const merged: UnifiedSearchResult[] = [
      ...filteredEvents.map((event) => ({
        kind: 'event' as const,
        sortKey: `${event.eventDate} ${event.startTime || ''}`,
        event,
      })),
      ...filteredInteqal.map((item) => ({
        kind: 'inteqal' as const,
        sortKey: `${item.burialDate} ${item.burialTime || ''}`,
        item,
      })),
    ];

    if (hasCustomDateRange || timeScope !== 'all') {
      merged.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
    }
    return merged;
  }, [filteredEvents, filteredInteqal, categoryFilter, timeScope, hasCustomDateRange]);

  const visibleResults = useMemo(
    () => combinedResults.slice(0, visibleCount),
    [combinedResults, visibleCount]
  );

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (categoryFilter !== 'all') count++;
    if (subcategoryFilter) count++;
    if (hasCustomDateRange || timeScope !== 'upcoming') count++;
    if (cityFilter !== 'all') count++;
    if (areaFilter.trim()) count++;
    if (audienceFilter !== 'all') count++;
    return count;
  }, [
    categoryFilter,
    subcategoryFilter,
    hasCustomDateRange,
    timeScope,
    cityFilter,
    areaFilter,
    audienceFilter,
  ]);

  const hasAnyActiveFilterOrQuery =
    Boolean(searchQuery.trim()) || activeFilterCount > 0;

  const isInteqalCategory = categoryFilter === 'cat_intaqal';
  const isSoberCategory =
    isInteqalCategory ||
    categoryFilter === ESAL_E_SAWAB_CATEGORY_ID ||
    categoryFilter === 'cat_fateha';
  const showSearchPopover =
    searchFocused &&
    (searchQuery.trim().length > 0 ? liveSuggestions.length > 0 : recentSearches.length > 0);

  return (
    <div className="space-y-4">
      {/* Compact Full-Width Search Bar + Filter Trigger */}
      <div ref={searchBoxRef} className="relative">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (searchQuery.trim()) {
              recordRecentSearch(searchQuery);
            }
            setSearchFocused(false);
            searchInputRef.current?.blur();
          }}
          className="flex items-center gap-2"
        >
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-[#777A73] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onFocus={() => setSearchFocused(true)}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setSearchFocused(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setSearchFocused(false);
                }
              }}
              placeholder={t.explore.searchPlaceholder}
              aria-label={t.explore.searchPlaceholder}
              className="w-full h-11 min-h-[44px] pl-10 pr-10 rounded-xl bg-[#FFFDF9] border border-[#B89B52]/45 focus:border-[#075B46] focus:outline-none focus:ring-2 focus:ring-[#075B46]/15 text-sm text-[#252B29] placeholder:text-[#777A73] shadow-xs transition-colors"
            />
            {searchQuery.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label={t.actions.close}
                className="w-9 h-9 rounded-full hover:bg-[#075B46]/10 text-[#777A73] hover:text-[#075B46] flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleOpenFilters}
            aria-label={t.explore.filtersButton}
            title={t.explore.filtersButton}
            className={`relative h-11 min-h-[44px] min-w-[44px] px-3 rounded-xl border inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors shadow-xs ${
              activeFilterCount > 0
                ? 'bg-[#075B46] text-[#F8F5EB] border-[#B89B52]/65'
                : 'bg-[#FFFDF9] text-[#075B46] border-[#B89B52]/45 hover:border-[#075B46] hover:bg-[#075B46]/[0.05]'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline text-xs font-semibold">
              {t.explore.filtersButton}
            </span>
            {activeFilterCount > 0 && (
              <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#B89B52] text-[#252B29] text-[10px] font-bold flex items-center justify-center tabular-nums">
                {activeFilterCount}
              </span>
            )}
          </button>
        </form>

        {/* Focus Popover: Live Suggestions or Recent Searches */}
        {showSearchPopover && (
          <div className="absolute left-0 right-0 top-full mt-1.5 z-30 bg-[#FFFDF9] rounded-2xl border border-[#B89B52]/45 shadow-lg overflow-hidden">
            {searchQuery.trim().length > 0 ? (
              <div className="py-1.5">
                <div className="px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#777A73] flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#B89B52]" />
                  <span>{t.explore.suggestionsLabel}</span>
                </div>
                {liveSuggestions.map((item) => (
                  <button
                    key={`${item.kind}:${item.text}`}
                    type="button"
                    onClick={() => {
                      setSearchQuery(item.text);
                      recordRecentSearch(item.text);
                      setSearchFocused(false);
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2 text-left text-sm text-[#252B29] hover:bg-[#075B46]/[0.06] flex items-center justify-between gap-3 cursor-pointer transition-colors"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Search className="w-3.5 h-3.5 text-[#777A73] shrink-0" />
                      <span className="truncate font-medium">{item.text}</span>
                    </span>
                    <span className="text-[11px] uppercase tracking-wide text-[#777A73] shrink-0">
                      {item.kind}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <div className="py-1.5">
                <div className="px-3.5 py-1 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[#777A73] flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-[#B89B52]" />
                    <span>{t.explore.recentSearches}</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    className="text-xs font-medium text-[#075B46] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>{t.explore.clearHistory}</span>
                  </button>
                </div>
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setSearchQuery(term);
                      recordRecentSearch(term);
                      setSearchFocused(false);
                    }}
                    className="w-full min-h-[44px] px-3.5 py-2 text-left text-sm text-[#252B29] hover:bg-[#075B46]/[0.06] flex items-center gap-2.5 cursor-pointer transition-colors"
                  >
                    <History className="w-3.5 h-3.5 text-[#777A73] shrink-0" />
                    <span className="truncate">{term}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Quick Filters Carousel & Active Subcategory Pills */}
      <div className="space-y-2.5">
        <PeekCarousel
          items={quickFilterChips}
          itemKey={(chip) => chip.id}
          ariaLabel="Search quick filters"
          title="Quick Filters"
          variant="chips"
          cardWidth="auto"
          gap={12}
          showViewAll
          viewAllLabel="Filters"
          onViewAll={handleOpenFilters}
          renderItem={(chip, _idx, ctx) => {
            const selected =
              chip.id === 'all' ? categoryFilter === 'all' : categoryFilter === chip.id;
            return (
              <button
                type="button"
                onClick={() => {
                  if (ctx.shouldSuppressClick()) return;
                  if (chip.id === 'all') {
                    updateCategoryFilter('all');
                  } else {
                    updateCategoryFilter(selected ? 'all' : chip.id);
                  }
                }}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border inline-flex items-center gap-2 text-xs sm:text-sm font-medium shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                  selected
                    ? chip.isMourningCat
                      ? 'bg-[#1F2937] text-white border-[#1F2937] shadow-xs'
                      : 'bg-[#075B46] text-[#F8F5EB] border-[#075B46] shadow-xs'
                    : chip.isMourningCat
                    ? 'bg-[#F8FAFC] text-[#263238] border-slate-300 hover:border-[#1F2937]'
                    : 'bg-[#FFFDF9] text-[#252B29] border-[#B89B52]/40 hover:border-[#075B46]'
                }`}
              >
                {chip.iconName && (
                  <CategoryIcon
                    iconName={chip.iconName}
                    className={`w-3.5 h-3.5 shrink-0 ${
                      selected
                        ? 'text-white'
                        : chip.isMourningCat
                        ? 'text-[#1F2937]'
                        : 'text-[#075B46]'
                    }`}
                  />
                )}
                <span>{chip.label}</span>
              </button>
            );
          }}
        />

        {activeCategorySubcategories.length > 0 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => setSubcategoryFilter('')}
              className={`min-h-[32px] px-3 py-1 rounded-lg border text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                !subcategoryFilter
                  ? isSoberCategory
                    ? 'bg-[#1F2937] text-white border-[#1F2937]'
                    : 'bg-[#075B46] text-[#F8F5EB] border-[#075B46]'
                  : 'bg-white text-[#4E5B61] border-slate-200 hover:border-slate-400'
              }`}
            >
              {t.explore.allEventTypes}
            </button>
            {activeCategorySubcategories.map((sub) => {
              const selectedSub =
                normalizeSearchText(subcategoryFilter) === normalizeSearchText(sub.name);
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSubcategoryFilter(selectedSub ? '' : sub.name)}
                  className={`min-h-[32px] px-3 py-1 rounded-lg border text-xs font-semibold shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                    selectedSub
                      ? isSoberCategory
                        ? 'bg-[#1F2937] text-white border-[#1F2937]'
                        : 'bg-[#075B46] text-[#F8F5EB] border-[#075B46]'
                      : 'bg-white text-[#263238] border-slate-200 hover:border-slate-400'
                  }`}
                >
                  {sub.name}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Live Inteqal Confirmation Banner */}
      {isInteqalCategory && recentPublishedInteqalRef && (
        <div className="p-4 rounded-2xl bg-[#075B46]/10 border border-[#075B46]/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm font-medium text-[#075B46]">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>
              {t.inteqal.publishedBanner} (Ref:{' '}
              <span className="font-mono-tabular font-semibold">{recentPublishedInteqalRef}</span>)
            </span>
          </div>
          {onDismissPublishedBanner && (
            <button
              type="button"
              onClick={onDismissPublishedBanner}
              aria-label={t.actions.close}
              className="p-2 rounded-xl text-[#075B46] hover:bg-[#075B46]/10 cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      )}

      {/* Inteqal Category Header (Sober aesthetic, zero gold/ads) */}
      {isInteqalCategory && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 text-base font-bold text-[#263238]">
              <CategoryIcon iconName="grave" className="w-5 h-5 text-slate-500" />
              <h2>{t.inteqal.sectionTitle}</h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-500">{t.inteqal.sectionSubtitle}</p>
          </div>
        </div>
      )}

      {/* Results Area */}
      {isLoadingEvents && combinedResults.length === 0 ? (
        <div
          className={`rounded-2xl border p-10 text-center space-y-2.5 shadow-xs ${
            isSoberCategory ? 'bg-white border-slate-200' : 'bg-[#FFFDF9] border-[#B89B52]/30'
          }`}
        >
          <Loader2 className="w-6 h-6 animate-spin text-[#075B46] mx-auto" />
          <p className="text-sm text-[#777A73]">{t.explore.loadingEvents}</p>
        </div>
      ) : combinedResults.length === 0 ? (
        <div
          className={`rounded-2xl border p-8 sm:p-10 text-center space-y-3 shadow-xs ${
            isSoberCategory ? 'bg-white border-slate-200' : 'bg-[#FFFDF9] border-[#B89B52]/30'
          }`}
        >
          <Search
            className={`w-7 h-7 mx-auto opacity-85 ${
              isSoberCategory ? 'text-slate-400' : 'text-[#B89B52]'
            }`}
          />
          <p className="text-sm font-medium text-[#252B29]">
            {isInteqalCategory && !hasAnyActiveFilterOrQuery
              ? t.inteqal.noListings
              : timeScope === 'upcoming' && !hasAnyActiveFilterOrQuery
              ? t.explore.noUpcomingResults
              : t.explore.noResults}
          </p>
          {hasAnyActiveFilterOrQuery && (
            <button
              type="button"
              onClick={handleClearAllFilters}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#075B46] text-[#F8F5EB] text-xs sm:text-sm font-semibold hover:bg-[#054635] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
              <span>{t.explore.clearAllFilters}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {visibleResults.map((entry) =>
              entry.kind === 'event' ? (
                <SearchResultCard
                  key={`ev:${entry.event.id}`}
                  kind="event"
                  event={entry.event}
                  category={categoryMap[entry.event.categoryId]}
                  lang={lang}
                  hijriMonthStarts={hijriMonthStarts}
                  currentUid={currentUid}
                  onOpenContactRequest={onOpenContactRequest}
                  onSelect={onSelectEvent}
                  onSelectInteqalById={onSelectInteqalById}
                />
              ) : (
                <SearchResultCard
                  key={`iq:${entry.item.id}`}
                  kind="inteqal"
                  item={entry.item}
                  category={categoryMap['cat_intaqal']}
                  lang={lang}
                  hijriMonthStarts={hijriMonthStarts}
                  currentUid={currentUid}
                  onOpenContactRequest={onOpenContactRequest}
                  onSelect={(selected) => onSelectInteqal?.(selected)}
                />
              )
            )}
          </div>

          {combinedResults.length > visibleCount && (
            <div className="pt-1 flex justify-center">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + PAGE_BATCH_SIZE)}
                className="min-h-[44px] px-6 py-2 rounded-xl bg-[#FFFDF9] border border-[#B89B52]/45 text-sm font-semibold text-[#075B46] hover:bg-[#075B46]/[0.05] hover:border-[#075B46] cursor-pointer transition-colors shadow-xs"
              >
                {t.explore.loadMore}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Mobile-First Filters Bottom Sheet */}
      {showFiltersModal && (
        <div
          className="fixed inset-0 z-50 bg-[#043629]/50 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4"
          onClick={() => setShowFiltersModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t.explore.filtersButton}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-lg max-h-[88vh] bg-[#FFFDF9] rounded-t-3xl sm:rounded-3xl border border-[#B89B52]/45 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Mobile Drag Handle */}
            <div className="sm:hidden pt-2.5 pb-1 flex justify-center bg-[#F8F5EB]">
              <span
                className="w-10 h-1 rounded-full bg-[#B89B52]/45"
                aria-hidden="true"
              />
            </div>

            {/* Sheet Header */}
            <div className="px-4 sm:px-5 py-3 border-b border-[#B89B52]/25 flex items-center justify-between bg-[#F8F5EB]">
              <div className="flex items-center gap-2 text-base font-bold text-[#075B46]">
                <SlidersHorizontal className="w-4 h-4 text-[#B89B52]" />
                <h2>{t.explore.filtersButton}</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowFiltersModal(false)}
                aria-label={t.actions.close}
                className="min-w-[44px] min-h-[44px] px-2 rounded-xl hover:bg-[#075B46]/10 text-[#777A73] hover:text-[#252B29] inline-flex items-center justify-center gap-1 text-xs font-semibold cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>{t.actions.close}</span>
              </button>
            </div>

            {/* Scrollable Filter Sections */}
            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1">
              {/* 1. Main Category */}
              <div className="space-y-1.5">
                <label
                  htmlFor="filter-main-category"
                  className="block text-xs font-semibold uppercase tracking-wide text-[#777A73]"
                >
                  {t.explore.mainCategoryLabel}
                </label>
                <select
                  id="filter-main-category"
                  value={draftCategory}
                  onChange={(e) => {
                    setDraftCategory(e.target.value);
                    setDraftSubcategory('');
                  }}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#B89B52]/45 focus:border-[#075B46] focus:outline-none text-sm text-[#252B29]"
                >
                  <option value="all">{t.explore.allCategories}</option>
                  {activeCategories.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {getCategoryLabel(cat, lang)}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Event Type (Dynamic based on Main Category) */}
              {draftSubcategories.length > 0 && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="filter-subcategory"
                    className="block text-xs font-semibold uppercase tracking-wide text-[#777A73]"
                  >
                    {t.explore.eventTypeLabel}
                  </label>
                  <select
                    id="filter-subcategory"
                    value={draftSubcategory}
                    onChange={(e) => setDraftSubcategory(e.target.value)}
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#B89B52]/45 focus:border-[#075B46] focus:outline-none text-sm text-[#252B29]"
                  >
                    <option value="">{t.explore.allEventTypes}</option>
                    {draftSubcategories.map((sub) => (
                      <option key={sub.id} value={sub.name}>
                        {sub.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* 3. Event Audience */}
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold uppercase tracking-wide text-[#777A73]">
                  {t.explore.audienceLabel}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'all', label: t.explore.audienceAll },
                      { id: 'men', label: t.audience.men },
                      { id: 'women', label: t.audience.women },
                      { id: 'both', label: t.audience.both },
                    ] as const
                  ).map((opt) => {
                    const selected = draftAudience === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDraftAudience(opt.id)}
                        className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#075B46] text-[#F8F5EB] border-[#B89B52]/70'
                            : 'bg-white text-[#252B29] border-[#B89B52]/40 hover:border-[#075B46]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Date (Today | Upcoming | All Events | Custom Date Range) */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold uppercase tracking-wide text-[#777A73]">
                  {t.explore.filterByDate}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'today', label: t.explore.todayTab },
                      { id: 'upcoming', label: t.explore.upcomingTab },
                      { id: 'all', label: t.explore.allEventsTab },
                      { id: 'custom', label: t.explore.customDateRange },
                    ] as const
                  ).map((opt) => {
                    const selected = draftDateMode === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setDraftDateMode(opt.id);
                          if (opt.id !== 'custom') {
                            setDraftDateFrom('');
                            setDraftDateTo('');
                          }
                        }}
                        className={`min-h-[42px] px-2.5 py-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors text-center ${
                          selected
                            ? 'bg-[#075B46] text-[#F8F5EB] border-[#B89B52]/70'
                            : 'bg-white text-[#252B29] border-[#B89B52]/40 hover:border-[#075B46]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {draftDateMode === 'custom' && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <div className="space-y-1">
                      <label
                        htmlFor="filter-date-from"
                        className="block text-[11px] font-medium text-[#777A73]"
                      >
                        {t.explore.fromDateLabel}
                      </label>
                      <input
                        id="filter-date-from"
                        type="date"
                        value={draftDateFrom}
                        onChange={(e) => {
                          const next = e.target.value;
                          setDraftDateFrom(next);
                          if (draftDateTo && next && draftDateTo < next) {
                            setDraftDateTo(next);
                          }
                        }}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#B89B52]/45 focus:border-[#075B46] focus:outline-none text-xs sm:text-sm text-[#252B29]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="filter-date-to"
                        className="block text-[11px] font-medium text-[#777A73]"
                      >
                        {t.explore.toDateLabel}
                      </label>
                      <input
                        id="filter-date-to"
                        type="date"
                        min={draftDateFrom || undefined}
                        value={draftDateTo}
                        onChange={(e) => setDraftDateTo(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#B89B52]/45 focus:border-[#075B46] focus:outline-none text-xs sm:text-sm text-[#252B29]"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* 5. Location (City & Area / Locality) */}
              <div className="space-y-2">
                <span className="block text-xs font-semibold uppercase tracking-wide text-[#777A73]">
                  {t.explore.locationLabel}
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label
                      htmlFor="filter-city"
                      className="block text-[11px] font-medium text-[#777A73]"
                    >
                      {t.profile.city}
                    </label>
                    <select
                      id="filter-city"
                      value={draftCity}
                      onChange={(e) => setDraftCity(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#B89B52]/45 focus:border-[#075B46] focus:outline-none text-sm text-[#252B29]"
                    >
                      <option value="all">{t.explore.allCities}</option>
                      {sortedCityOptions.map((cityName) => (
                        <option key={cityName} value={cityName}>
                          {cityName}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="filter-area"
                      className="block text-[11px] font-medium text-[#777A73]"
                    >
                      {t.explore.areaLabel}
                    </label>
                    <input
                      id="filter-area"
                      type="text"
                      list="explore-area-options"
                      value={draftArea}
                      onChange={(e) => setDraftArea(e.target.value)}
                      placeholder={t.explore.areaPlaceholder}
                      className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-white border border-[#B89B52]/45 focus:border-[#075B46] focus:outline-none text-sm text-[#252B29]"
                    />
                    <datalist id="explore-area-options">
                      {areaSuggestions.map((areaName) => (
                        <option key={areaName} value={areaName} />
                      ))}
                    </datalist>
                  </div>
                </div>
              </div>
            </div>

            {/* Sticky Sheet Footer */}
            <div className="px-4 sm:px-5 py-3.5 border-t border-[#B89B52]/25 bg-[#F8F5EB] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleClearModalDraftFilters}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-[#B89B52]/45 text-xs sm:text-sm font-semibold text-[#777A73] hover:text-[#075B46] hover:border-[#075B46] cursor-pointer transition-colors"
              >
                {t.explore.clearAll}
              </button>
              <button
                type="button"
                onClick={handleApplyDraftFilters}
                className="min-h-[44px] px-6 py-2 rounded-xl bg-[#075B46] text-[#F8F5EB] text-xs sm:text-sm font-semibold hover:bg-[#054635] cursor-pointer transition-colors shadow-xs"
              >
                {t.explore.applyFilters}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

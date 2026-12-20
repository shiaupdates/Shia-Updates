import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';

export interface PeekCarouselItemContext {
  trackRef: RefObject<HTMLUListElement | null>;
  eagerImage: boolean;
  shouldSuppressClick: () => boolean;
}

export interface PeekCarouselProps<T> {
  items: T[];
  renderItem: (item: T, index: number, ctx: PeekCarouselItemContext) => ReactNode;
  itemKey?: (item: T, index: number) => string;
  ariaLabel: string;
  title?: ReactNode;
  headingSubtitle?: ReactNode;
  headingExtra?: ReactNode;
  /** Default: '86%' on mobile (automatically expands to 92% on large/xlarge text scale unless 'auto'). */
  cardWidth?: string;
  /** Optional desktop slide width CSS expression (e.g. '100%' for Hero Banner, 'auto' for chips). */
  desktopCardWidth?: string;
  /** Gap between slides in px on mobile. Default: 12. */
  gap?: number;
  /** Optional desktop gap in px. Defaults to 20 (or 12 for chips). */
  desktopGap?: number;
  /** Only enabled on Home banner. */
  showDots?: boolean;
  /** Only enabled on Home banner (5s interval, stops immediately on touch/interaction). */
  autoPlay?: boolean;
  autoPlayIntervalMs?: number;
  /** Renders "View All" button in the heading (when title present) AND "View All" card at end of track. */
  showViewAll?: boolean;
  viewAllLabel?: string;
  viewAllSubtitle?: string;
  onViewAll?: () => void;
  renderViewAllCard?: () => ReactNode;
  /** Visual variant & layout tuning. */
  variant?: 'cards' | 'banner' | 'chips' | 'status';
  desktopCols?: 3 | 4;
  sober?: boolean;
  /** When true and items.length === 1, spans full width on both mobile & desktop. */
  singleFullWidth?: boolean;
  /** Default true: scales mobile slide width from 86% to 92% on large/xlarge text scale. Set false for Home banner. */
  scalable?: boolean;
  previousLabel?: string;
  nextLabel?: string;
  className?: string;
}

function getDefaultItemKey<T>(item: T, index: number): string {
  if (item && typeof item === 'object' && 'id' in item) {
    const idVal = (item as { id?: unknown }).id;
    if (typeof idVal === 'string' || typeof idVal === 'number') {
      return String(idVal);
    }
  }
  return `slide_${index}`;
}

export function PeekCarousel<T>({
  items,
  renderItem,
  itemKey = getDefaultItemKey,
  ariaLabel,
  title,
  headingSubtitle,
  headingExtra,
  cardWidth = '86%',
  desktopCardWidth,
  gap = 12,
  desktopGap,
  showDots = false,
  autoPlay = false,
  autoPlayIntervalMs = 5000,
  showViewAll = false,
  viewAllLabel = 'View All',
  viewAllSubtitle,
  onViewAll,
  renderViewAllCard,
  variant = 'cards',
  desktopCols = 3,
  sober = false,
  singleFullWidth = false,
  scalable = true,
  previousLabel = 'Previous items',
  nextLabel = 'Next items',
  className = '',
}: PeekCarouselProps<T>) {
  const trackRef = useRef<HTMLUListElement>(null);
  const suppressClickUntilRef = useRef<number>(0);

  const [isDragging, setIsDragging] = useState(false);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(items.length > 1);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const [autoStopped, setAutoStopped] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);

  const isSingle = items.length === 1;
  const isChips = variant === 'chips' || cardWidth === 'auto';
  const isBanner = variant === 'banner';
  const showEndViewAllCard = Boolean(!isSingle && showViewAll && onViewAll);
  const totalSlides = items.length + (showEndViewAllCard ? 1 : 0);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const updateScrollState = useCallback(() => {
    const el = trackRef.current;
    if (!el || totalSlides <= 1) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
      return;
    }

    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    if (maxScroll <= 8) {
      setCanScrollLeft(false);
      setCanScrollRight(false);
    } else {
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
    }

    if (showDots && items.length > 1) {
      const firstEl = el.children[0] as HTMLElement | undefined;
      if (!firstEl) return;
      const baseOffset = firstEl.offsetLeft;
      const currentPos = Math.abs(el.scrollLeft) + baseOffset;
      let closestIdx = 0;
      let closestDist = Number.POSITIVE_INFINITY;
      for (let i = 0; i < items.length; i++) {
        const child = el.children[i] as HTMLElement | undefined;
        if (!child) continue;
        const dist = Math.abs(Math.abs(child.offsetLeft) - currentPos);
        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = i;
        }
      }
      setActiveIndex(closestIdx);
    }
  }, [totalSlides, showDots, items.length]);

  useEffect(() => {
    updateScrollState();
    const el = trackRef.current;
    if (!el || typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', updateScrollState);
      return () => window.removeEventListener('resize', updateScrollState);
    }
    const observer = new ResizeObserver(() => updateScrollState());
    observer.observe(el);
    window.addEventListener('resize', updateScrollState);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateScrollState);
    };
  }, [totalSlides, updateScrollState]);

  const scrollToSlide = useCallback(
    (index: number, behavior: ScrollBehavior = 'smooth') => {
      const el = trackRef.current;
      if (!el || items.length === 0) return;
      const clamped = ((index % items.length) + items.length) % items.length;
      setActiveIndex(clamped);

      const targetEl = el.children[clamped] as HTMLElement | undefined;
      const firstEl = el.children[0] as HTMLElement | undefined;
      if (!targetEl || !firstEl) return;

      const targetLeft = targetEl.offsetLeft - firstEl.offsetLeft;
      el.scrollTo({ left: targetLeft, behavior });
    },
    [items.length]
  );

  // Auto-play (strictly only when autoPlay prop is true, e.g. Home banner, stops on touch)
  useEffect(() => {
    if (
      !autoPlay ||
      items.length <= 1 ||
      isHovered ||
      autoStopped ||
      prefersReducedMotion
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      scrollToSlide((activeIndex + 1) % items.length);
    }, autoPlayIntervalMs);
    return () => window.clearInterval(timer);
  }, [
    autoPlay,
    autoPlayIntervalMs,
    items.length,
    isHovered,
    autoStopped,
    prefersReducedMotion,
    activeIndex,
    scrollToSlide,
  ]);

  useEffect(() => {
    if (activeIndex >= items.length && items.length > 0) {
      setActiveIndex(0);
      if (trackRef.current) {
        trackRef.current.scrollTo({ left: 0, behavior: 'auto' });
      }
    }
  }, [activeIndex, items.length]);

  const scrollByStep = useCallback(
    (direction: -1 | 1, manualInteraction = true) => {
      if (manualInteraction && autoPlay) {
        setAutoStopped(true);
      }
      if (isBanner && items.length > 1) {
        scrollToSlide(activeIndex + direction);
        return;
      }
      const el = trackRef.current;
      if (!el) return;
      const firstSlide = el.firstElementChild as HTMLElement | null;
      const computed = typeof window !== 'undefined' ? window.getComputedStyle(el) : null;
      const gapPx = computed
        ? parseFloat(computed.columnGap || computed.gap || String(gap)) || gap
        : gap;
      const step = isChips
        ? Math.max(220, Math.round(el.clientWidth * 0.65))
        : firstSlide
        ? firstSlide.getBoundingClientRect().width + gapPx
        : Math.max(260, Math.round(el.clientWidth * 0.86));
      el.scrollBy({ left: direction * step, behavior: 'smooth' });
    },
    [autoPlay, isBanner, items.length, activeIndex, scrollToSlide, gap, isChips]
  );

  const handleTrackKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    if (totalSlides <= 1 || e.target !== e.currentTarget) return;
    const el = trackRef.current;
    if (!el) return;
    const isRtl =
      typeof window !== 'undefined' && window.getComputedStyle(el).direction === 'rtl';

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      scrollByStep(isRtl ? -1 : 1, true);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      scrollByStep(isRtl ? 1 : -1, true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      if (autoPlay) setAutoStopped(true);
      if (isBanner) setActiveIndex(0);
      el.scrollTo({ left: 0, behavior: 'smooth' });
    } else if (e.key === 'End') {
      e.preventDefault();
      if (autoPlay) setAutoStopped(true);
      if (isBanner) setActiveIndex(Math.max(0, items.length - 1));
      el.scrollTo({ left: isRtl ? -el.scrollWidth : el.scrollWidth, behavior: 'smooth' });
    }
  };

  const handleMousePointerDown = (e: ReactPointerEvent<HTMLUListElement>) => {
    if (e.pointerType !== 'mouse' || e.button !== 0 || totalSlides <= 1) return;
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
        if (autoPlay) setAutoStopped(true);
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
        updateScrollState();
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', cleanup);
    window.addEventListener('pointercancel', cleanup);
  };

  const effectiveDesktopGap = desktopGap ?? (isBanner ? 0 : isChips ? 10 : 20);
  const trackStyle = useMemo(
    () =>
      ({
        '--peek-gap': `${gap}px`,
        '--peek-desktop-gap': `${effectiveDesktopGap}px`,
        '--peek-card-width': cardWidth,
        ...(desktopCardWidth ? { '--peek-desktop-card-width': desktopCardWidth } : {}),
      }) as CSSProperties,
    [gap, effectiveDesktopGap, cardWidth, desktopCardWidth]
  );

  if (items.length === 0) return null;

  const arrowToneClass = isBanner
    ? 'bg-[#043D2E]/80 hover:bg-[#075B45] border-[#BD984B]/60 text-[#FAF7F0] backdrop-blur-sm'
    : sober
    ? 'bg-white/95 border-slate-300 text-[#1F2937] hover:bg-[#1F2937] hover:text-white hover:border-[#1F2937]'
    : 'bg-[#FFFDF8]/95 border-[#BD984B]/55 text-[#075B45] hover:bg-[#075B45] hover:text-[#FAF7F0] hover:border-[#075B45]';

  const getDesktopColumnsClass = () => {
    if (desktopCardWidth === '100%') return 'md:w-full';
    if (isChips || desktopCardWidth === 'auto') return 'w-auto';
    if (desktopCols === 4) {
      return 'md:w-[calc((100%-2.5rem)/3)] lg:w-[calc((100%-3.75rem)/4)]';
    }
    return 'md:w-[calc((100%-1.25rem)/2)] lg:w-[calc((100%-2.5rem)/3)]';
  };

  const slideScaleClass = scalable ? 'peek-carousel-slide--scalable' : '';
  const slideWidthClass = isSingle
    ? singleFullWidth || isBanner
      ? 'w-full shrink-0'
      : isChips
      ? 'w-auto shrink-0'
      : `w-full ${getDesktopColumnsClass()} shrink-0`
    : isChips
    ? 'w-auto shrink-0 snap-start'
    : desktopCardWidth
    ? `peek-carousel-slide ${slideScaleClass} shrink-0 snap-start ${isBanner ? 'snap-always' : ''}`
    : `peek-carousel-slide ${slideScaleClass} ${getDesktopColumnsClass()} shrink-0 snap-start`;

  const showLeftArrow = !isSingle && (isBanner || canScrollLeft);
  const showRightArrow = !isSingle && (isBanner || canScrollRight);

  return (
    <section
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      onMouseEnter={() => {
        if (autoPlay) setIsHovered(true);
      }}
      onMouseLeave={() => {
        if (autoPlay) setIsHovered(false);
      }}
      onTouchStart={() => {
        if (autoPlay) setAutoStopped(true);
      }}
      onWheel={() => {
        if (autoPlay) setAutoStopped(true);
      }}
      className={`${isBanner ? 'space-y-2' : 'space-y-3.5'} ${className}`}
    >
      {(title || headingExtra || (showViewAll && onViewAll)) && (
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1">
            {typeof title === 'string' ? (
              <div className="flex items-center gap-2.5 min-w-0">
                <svg
                  viewBox="0 0 24 24"
                  className={`w-[16px] h-[16px] sm:w-[18px] sm:h-[18px] shrink-0 ${
                    sober ? 'text-[#111827]' : 'text-[#BD984B]'
                  }`}
                  fill="currentColor"
                  aria-hidden="true"
                >
                  <path d="M12 2.5L21.5 12L12 21.5L2.5 12L12 2.5Z" />
                </svg>
                <h2
                  className={`text-lg sm:text-xl font-bold tracking-tight truncate ${
                    sober ? 'text-[#1F2937]' : 'text-[#075B45]'
                  }`}
                >
                  {title}
                </h2>
              </div>
            ) : (
              title
            )}
            {headingSubtitle && <div className="mt-0.5">{headingSubtitle}</div>}
          </div>

          <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
            {headingExtra}
            {showViewAll && onViewAll && (
              <button
                type="button"
                onClick={onViewAll}
                className={`inline-flex items-center gap-1 text-sm font-semibold hover:underline cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
                  sober
                    ? 'text-slate-600 hover:text-[#263238]'
                    : 'text-[#075B45] hover:text-[#054635]'
                }`}
              >
                <span>{viewAllLabel}</span>
                <ArrowRight
                  className={`w-4 h-4 ${sober ? 'text-slate-400' : 'text-[#BD984B]'}`}
                />
              </button>
            )}
          </div>
        </div>
      )}

      <div
        className={
          isSingle
            ? 'relative group/carousel'
            : 'relative -mx-4 sm:-mx-6 md:mx-0 group/carousel'
        }
      >
        {showLeftArrow && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              scrollByStep(-1, true);
            }}
            aria-label={previousLabel}
            className={`hidden md:flex items-center justify-center rounded-full border shadow-md transition-colors absolute top-1/2 -translate-y-1/2 z-20 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#075B45] focus-visible:outline-offset-2 ${
              isBanner
                ? 'w-10 h-10 left-3'
                : isChips
                ? 'w-9 h-9 -left-3'
                : 'w-11 h-11 -left-3'
            } ${arrowToneClass}`}
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {showRightArrow && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              scrollByStep(1, true);
            }}
            aria-label={nextLabel}
            className={`hidden md:flex items-center justify-center rounded-full border shadow-md transition-colors absolute top-1/2 -translate-y-1/2 z-20 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#075B45] focus-visible:outline-offset-2 ${
              isBanner
                ? 'w-10 h-10 right-3'
                : isChips
                ? 'w-9 h-9 -right-3'
                : 'w-11 h-11 -right-3'
            } ${arrowToneClass}`}
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        <ul
          ref={trackRef}
          style={trackStyle}
          tabIndex={totalSlides <= 1 ? undefined : 0}
          onKeyDown={handleTrackKeyDown}
          onScroll={updateScrollState}
          onPointerDown={handleMousePointerDown}
          aria-label={
            totalSlides <= 1
              ? ariaLabel
              : `${ariaLabel}. Use left and right arrow keys or swipe horizontally.`
          }
          className={
            isSingle
              ? `flex items-stretch list-none m-0 p-0 ${
                  isBanner
                    ? 'rounded-2xl overflow-hidden bg-[#043D2E] border border-[#BD984B]/45 shadow-sm'
                    : ''
                }`
              : `peek-carousel-track flex items-stretch list-none m-0 overflow-x-auto overscroll-x-contain snap-x snap-mandatory scroll-smooth no-scrollbar pl-3 pr-3 scroll-pl-3 md:px-0 md:scroll-pl-0 ${
                  isBanner
                    ? 'pb-0 md:rounded-2xl md:border md:border-[#BD984B]/45 md:bg-[#043D2E] md:shadow-sm'
                    : 'pb-1 rounded-2xl'
                } ${isDragging ? 'cursor-grabbing' : 'md:cursor-grab'}`
          }
        >
          {items.map((item, idx) => (
            <li
              key={itemKey(item, idx)}
              aria-roledescription={isBanner ? 'slide' : undefined}
              className={`${slideWidthClass} min-w-0 flex`}
            >
              {renderItem(item, idx, {
                trackRef,
                eagerImage: idx < 3,
                shouldSuppressClick: () => Date.now() < suppressClickUntilRef.current,
              })}
            </li>
          ))}

          {showEndViewAllCard && (
            <li key="__peek_view_all__" className={`${slideWidthClass} min-w-0 flex`}>
              {renderViewAllCard ? (
                renderViewAllCard()
              ) : isChips ? (
                <button
                  type="button"
                  onClick={() => {
                    if (Date.now() < suppressClickUntilRef.current) return;
                    onViewAll?.();
                  }}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45] ${
                    sober
                      ? 'bg-slate-50 border-slate-300 text-[#1F2937] hover:bg-slate-100 hover:border-slate-500'
                      : 'bg-[#FFFDF8] border-[#BD984B]/55 text-[#075B45] hover:bg-[#FAF7F0] hover:border-[#075B45]'
                  }`}
                >
                  <span>{viewAllLabel}</span>
                  <ArrowRight
                    className={`w-3.5 h-3.5 ${sober ? 'text-slate-500' : 'text-[#BD984B]'}`}
                  />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    if (Date.now() < suppressClickUntilRef.current) return;
                    onViewAll?.();
                  }}
                  className={`w-full h-full rounded-2xl border transition-all cursor-pointer flex flex-col items-center justify-center gap-2.5 text-center p-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#075B45] ${
                    variant === 'status' ? 'min-h-[84px] py-3 px-4' : 'min-h-[170px]'
                  } ${
                    sober
                      ? 'bg-slate-50 border-slate-300 text-[#1F2937] hover:bg-slate-100 hover:border-slate-500 shadow-xs'
                      : 'bg-[#FFFDF8] border-[#BD984B]/45 text-[#075B45] hover:bg-[#FAF7F0] hover:border-[#075B45] shadow-[0_2px_10px_-4px_rgba(7,91,69,0.08)]'
                  }`}
                >
                  <span
                    className={`w-11 h-11 rounded-full flex items-center justify-center border shrink-0 ${
                      sober
                        ? 'bg-white border-slate-300 text-[#1F2937]'
                        : 'bg-[#075B45]/10 border-[#075B45]/25 text-[#075B45]'
                    }`}
                  >
                    <ArrowRight className="w-5 h-5" />
                  </span>
                  <span className="space-y-0.5">
                    <span className="block text-sm sm:text-base font-bold leading-snug">
                      {viewAllLabel}
                    </span>
                    {viewAllSubtitle && (
                      <span
                        className={`block text-xs ${
                          sober ? 'text-slate-500' : 'text-[#4E5B61]'
                        }`}
                      >
                        {viewAllSubtitle}
                      </span>
                    )}
                  </span>
                </button>
              )}
            </li>
          )}

          {!isSingle && (
            <li aria-hidden="true" className="w-px shrink-0 md:hidden list-none" />
          )}
        </ul>
      </div>

      {showDots && !isSingle && items.length > 1 && (
        <>
          <div
            className="flex items-center justify-center gap-1.5"
            role="tablist"
            aria-label={`${ariaLabel} slide indicators`}
          >
            {items.map((item, idx) => (
              <button
                key={itemKey(item, idx)}
                type="button"
                role="tab"
                aria-selected={idx === activeIndex}
                data-compact-icon="true"
                onClick={() => {
                  if (autoPlay) setAutoStopped(true);
                  scrollToSlide(idx);
                }}
                aria-label={`Slide ${idx + 1} of ${items.length}`}
                className={`h-[8px] rounded-full transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#075B45] focus-visible:outline-offset-2 ${
                  idx === activeIndex
                    ? 'w-[22px] bg-[#075B45]'
                    : 'w-[8px] bg-[#BD984B]/45 hover:bg-[#BD984B]/80'
                }`}
              />
            ))}
          </div>
          <span className="sr-only" aria-live={autoStopped || isHovered ? 'polite' : 'off'}>
            Slide {activeIndex + 1} of {items.length}
          </span>
        </>
      )}
    </section>
  );
}

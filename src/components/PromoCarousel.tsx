import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Building2,
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Landmark,
  MapPin,
  Phone,
  Share2,
} from 'lucide-react';
import type { LanguageCode, PromotionalBanner } from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { LazyCarouselImage, ResilientImage } from './CategoryIcon';
import { formatReadableDate, sanitizeExternalBannerUrl } from '../utils/formatters';
import { buildAbsoluteDetailUrl } from '../utils/routing';

interface PromoCarouselProps {
  banners: PromotionalBanner[];
  lang: LanguageCode;
  onBannerClick: (banner: PromotionalBanner) => void;
}

export function PromoCarousel({ banners, lang, onBannerClick }: PromoCarouselProps) {
  const t = TRANSLATIONS[lang];
  const trackRef = useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const scrollToSlide = useCallback(
    (index: number) => {
      const el = trackRef.current;
      if (!el || banners.length === 0) return;
      const clamped = ((index % banners.length) + banners.length) % banners.length;
      setActiveIndex(clamped);
      const slideWidth = el.clientWidth;
      if (slideWidth > 0) {
        el.scrollTo({ left: clamped * slideWidth, behavior: 'smooth' });
      }
    },
    [banners.length]
  );

  useEffect(() => {
    if (banners.length <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      scrollToSlide((activeIndex + 1) % banners.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [banners.length, isPaused, activeIndex, scrollToSlide]);

  useEffect(() => {
    if (activeIndex >= banners.length && banners.length > 0) {
      setActiveIndex(0);
      if (trackRef.current) {
        trackRef.current.scrollTo({ left: 0, behavior: 'auto' });
      }
    }
  }, [activeIndex, banners.length]);

  const handleTrackScroll = useCallback(() => {
    const el = trackRef.current;
    if (!el || el.clientWidth <= 0) return;
    const nextIdx = Math.round(Math.abs(el.scrollLeft) / el.clientWidth);
    if (nextIdx >= 0 && nextIdx < banners.length && nextIdx !== activeIndex) {
      setActiveIndex(nextIdx);
    }
  }, [banners.length, activeIndex]);

  if (banners.length === 0) return null;

  const getTypeLabel = (banner: PromotionalBanner) => {
    if (banner.type === 'sponsored') return t.home.sponsored;
    if (banner.type === 'announcement') return t.home.announcement;
    return t.home.communityGraphic;
  };

  return (
    <section
      aria-label="Community Highlights and Promotions"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onTouchStart={() => setIsPaused(true)}
      onTouchEnd={() => setIsPaused(false)}
      className="relative overflow-hidden rounded-2xl bg-[#043D2E] border border-[#BD984B]/45 shadow-sm"
    >
      <div
        ref={trackRef}
        onScroll={handleTrackScroll}
        className="flex overflow-x-auto snap-x snap-mandatory scroll-smooth no-scrollbar overscroll-x-contain"
      >
        {banners.map((banner, idx) => {
          const destinationUrl = sanitizeExternalBannerUrl(banner.linkUrl);
          const isNearActive = idx === 0 || Math.abs(idx - activeIndex) <= 1;

          const slideFallback = (
            <div className="w-full h-full bg-gradient-to-br from-[#075B45] via-[#054635] to-[#043D2E] islamic-lattice-bg flex flex-col items-center justify-center p-4 text-center">
              <Landmark className="w-7 h-7 text-[#BD984B] mb-1.5" />
              <span className="text-xs font-medium text-[#FAF7F0]/95 line-clamp-2 max-w-[200px]">
                {banner.title}
              </span>
            </div>
          );

          const slideInner = (
            <>
              <LazyCarouselImage
                src={banner.imageUrl}
                alt={banner.title}
                eager={isNearActive}
                scrollRootRef={trackRef}
                rootMargin="0px 420px 0px 420px"
                placeholderClassName="bg-[#043D2E]"
                fallback={slideFallback}
                className={`w-full h-full object-cover transition-transform duration-500 ${
                  destinationUrl ? 'group-hover:scale-[1.02]' : ''
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/40 to-black/15 pointer-events-none" />

              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 md:p-8 flex flex-col justify-end pointer-events-none">
                <div className="flex items-center gap-2 text-xs font-medium text-[#BD984B] mb-1.5">
                  <span>{getTypeLabel(banner)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{banner.city}</span>
                  {banner.businessName && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{banner.businessName}</span>
                    </>
                  )}
                  {destinationUrl && (
                    <ExternalLink className="w-3.5 h-3.5 text-[#BD984B] shrink-0" aria-hidden="true" />
                  )}
                </div>
                <h2 className="text-lg sm:text-2xl md:text-3xl font-semibold text-[#FAF7F0] leading-tight max-w-3xl text-balance">
                  {banner.title}
                </h2>
                {banner.subtitle && (
                  <p className="mt-1.5 text-xs sm:text-sm text-[#FAF7F0]/85 line-clamp-2 max-w-2xl">
                    {banner.subtitle}
                  </p>
                )}
              </div>
            </>
          );

          return (
            <div key={banner.id} className="w-full shrink-0 snap-start snap-always">
              {destinationUrl ? (
                <a
                  href={destinationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => onBannerClick(banner)}
                  aria-label={`${banner.title} — opens external link in new tab`}
                  className="relative aspect-[16/9] md:aspect-[21/9] max-h-[340px] w-full cursor-pointer group focus:outline-none block"
                >
                  {slideInner}
                </a>
              ) : (
                <div className="relative aspect-[16/9] md:aspect-[21/9] max-h-[340px] w-full block">
                  {slideInner}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {banners.length > 1 && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              scrollToSlide(activeIndex - 1);
            }}
            aria-label="Previous slide"
            className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#043D2E]/65 hover:bg-[#075B45] border border-[#BD984B]/50 text-[#FAF7F0] items-center justify-center backdrop-blur-sm transition-colors cursor-pointer z-10"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              scrollToSlide(activeIndex + 1);
            }}
            aria-label="Next slide"
            className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-[#043D2E]/65 hover:bg-[#075B45] border border-[#BD984B]/50 text-[#FAF7F0] items-center justify-center backdrop-blur-sm transition-colors cursor-pointer z-10"
          >
            <ChevronRight className="w-5 h-5" />
          </button>

          <div className="absolute bottom-3 right-4 sm:bottom-5 sm:right-6 flex items-center gap-1.5 z-10">
            {banners.map((b, idx) => (
              <button
                key={b.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  scrollToSlide(idx);
                }}
                aria-label={`Slide ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  idx === activeIndex ? 'w-6 bg-[#BD984B]' : 'w-2 bg-white/45 hover:bg-white/75'
                }`}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

export function BannerDetailView({
  banner,
  lang,
}: {
  banner: PromotionalBanner;
  lang: LanguageCode;
}) {
  const t = TRANSLATIONS[lang];
  const [shareCopied, setShareCopied] = useState(false);

  const typeLabel =
    banner.type === 'sponsored'
      ? t.home.sponsored
      : banner.type === 'announcement'
      ? t.home.announcement
      : t.home.communityGraphic;

  const handleShare = async () => {
    const shareUrl = buildAbsoluteDetailUrl('banner', banner.id);
    const text = `${banner.title}${banner.businessName ? ` — ${banner.businessName}` : ''} (${banner.city})`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: banner.title, text, url: shareUrl });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
      }
    }
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        setShareCopied(true);
        window.setTimeout(() => setShareCopied(false), 2500);
      }
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={handleShare}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FFFDF8] border border-[#BD984B]/45 text-sm font-medium text-[#263238] hover:border-[#075B45]/50 hover:bg-[#F4EFE2] inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
        >
          {shareCopied ? (
            <>
              <Check className="w-4 h-4 text-[#075B45]" />
              <span className="text-[#075B45]">{t.actions.linkCopied}</span>
            </>
          ) : (
            <>
              <Share2 className="w-4 h-4 text-[#075B45]" />
              <span>{t.actions.share}</span>
            </>
          )}
        </button>
      </div>

      <article className="bg-[#FFFDF8] rounded-[20px] overflow-hidden border border-[#BD984B]/45 shadow-sm">
        <div className="relative aspect-[16/9] max-h-[380px] w-full bg-[#043D2E]">
          <ResilientImage
            src={banner.imageUrl}
            alt={banner.title}
            fallbackTitle={banner.title}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />
          <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8">
            <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-medium text-[#BD984B] mb-2">
              <span>{typeLabel}</span>
              <span aria-hidden="true">·</span>
              <span>{banner.city}</span>
            </div>
            <h1 className="text-xl sm:text-3xl font-semibold text-[#FAF7F0] leading-tight">
              {banner.title}
            </h1>
          </div>
        </div>

        <div className="p-5 sm:p-8 space-y-6">
          {banner.subtitle && (
            <p className="text-sm sm:text-base text-[#263238] leading-relaxed whitespace-pre-line">
              {banner.subtitle}
            </p>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pt-3 border-t border-[#BD984B]/25">
            <div className="flex items-start gap-3">
              <Calendar className="w-4 h-4 text-[#BD984B] mt-0.5 shrink-0" />
              <div>
                <div className="text-xs text-[#4E5B61]">Campaign Dates</div>
                <div className="font-medium text-[#263238] tabular-nums">
                  {formatReadableDate(banner.startDate, lang)} –{' '}
                  {formatReadableDate(banner.endDate, lang)}
                </div>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#BD984B] mt-0.5 shrink-0" />
              <div>
                <div className="text-xs text-[#4E5B61]">{t.profile.city}</div>
                <div className="font-medium text-[#263238]">{banner.city}</div>
              </div>
            </div>

            {banner.businessName && (
              <div className="flex items-start gap-3">
                <Building2 className="w-4 h-4 text-[#BD984B] mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-[#4E5B61]">{t.ads.businessName}</div>
                  <div className="font-semibold text-[#263238]">{banner.businessName}</div>
                  {banner.businessCategory && (
                    <div className="text-xs text-[#4E5B61]">{banner.businessCategory}</div>
                  )}
                </div>
              </div>
            )}

            {banner.contactDetails && (
              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#BD984B] mt-0.5 shrink-0" />
                <div>
                  <div className="text-xs text-[#4E5B61]">{t.details.contact}</div>
                  <div className="font-medium text-[#263238]">{banner.contactDetails}</div>
                </div>
              </div>
            )}
          </div>

          {sanitizeExternalBannerUrl(banner.linkUrl) && (
            <div className="pt-4 border-t border-[#BD984B]/25 flex flex-wrap items-center gap-3">
              <a
                href={sanitizeExternalBannerUrl(banner.linkUrl) || '#'}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] inline-flex items-center gap-2 transition-colors whitespace-nowrap"
              >
                <span>Visit Link</span>
                <ExternalLink className="w-4 h-4" />
              </a>
            </div>
          )}
        </div>
      </article>
    </div>
  );
}

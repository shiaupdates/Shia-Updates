import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MapPin,
  Phone,
} from 'lucide-react';
import type { LanguageCode, PromotionalBanner } from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { formatReadableDate } from '../utils/formatters';
import {
  resolveBannerBrandName,
  resolveBannerImageSrc,
  resolveBannerTagline,
  sanitizeHttpsPromotionUrl,
} from '../utils/promotionHelpers';
import { ExternalLinkNoticeDialog } from './ExternalLinkNoticeDialog';
import { ResilientImage } from './CategoryIcon';
import { Icon } from './ui';

interface DesktopAdSliderProps {
  banners: PromotionalBanner[];
  lang: LanguageCode;
  onBannerClick: (banner: PromotionalBanner) => void;
}

const AUTO_ADVANCE_MS = 6000;

export function DesktopAdSlider({
  banners,
  lang,
  onBannerClick,
}: DesktopAdSliderProps) {
  const t = TRANSLATIONS[lang];
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [userInteracted, setUserInteracted] = useState(false);
  const [pendingExternalBanner, setPendingExternalBanner] =
    useState<PromotionalBanner | null>(null);
  const timerRef = useRef<number | null>(null);

  const count = banners.length;
  const safeIndex = count > 0 ? activeIndex % count : 0;

  useEffect(() => {
    if (safeIndex !== activeIndex) {
      setActiveIndex(safeIndex);
    }
  }, [safeIndex, activeIndex]);

  useEffect(() => {
    if (count <= 1 || isPaused || userInteracted) return undefined;
    timerRef.current = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % count);
    }, AUTO_ADVANCE_MS);
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [count, isPaused, userInteracted]);

  if (count === 0) return null;

  const current = banners[safeIndex];
  const brandName = resolveBannerBrandName(current);
  const tagline = resolveBannerTagline(current);
  const rawSubtitle = current.subtitle?.trim() || '';
  const distinctDescription =
    rawSubtitle && rawSubtitle.toLowerCase() !== tagline.trim().toLowerCase()
      ? rawSubtitle
      : '';
  const imageSrc = resolveBannerImageSrc(current);
  const destinationUrl = sanitizeHttpsPromotionUrl(current.linkUrl);
  const contactText = current.contactDetails?.trim() || '';
  const typeLabel =
    current.type === 'sponsored'
      ? t.home.sponsored
      : current.type === 'announcement'
      ? t.home.announcement
      : t.home.communityGraphic;

  const goPrev = () => {
    setUserInteracted(true);
    setActiveIndex((prev) => (prev - 1 + count) % count);
  };

  const goNext = () => {
    setUserInteracted(true);
    setActiveIndex((prev) => (prev + 1) % count);
  };

  const goTo = (idx: number) => {
    setUserInteracted(true);
    setActiveIndex(idx);
  };

  return (
    <>
      <section
        aria-label="Featured Promotions"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
        onFocusCapture={() => setIsPaused(true)}
        onBlurCapture={() => setIsPaused(false)}
        className="relative h-full bg-surface rounded-3xl border border-accent/40 shadow-[0_8px_28px_-14px_rgba(7,91,69,0.22)] overflow-hidden grid grid-cols-[minmax(280px,336px)_1fr] xl:grid-cols-[364px_1fr] items-stretch"
      >
        {/* Left: Single uploaded 1:1 square creative preserved strictly 1:1 */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => onBannerClick(current)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onBannerClick(current);
            }
          }}
          aria-label={`View ${brandName}`}
          className="relative aspect-square w-full bg-primary-deep cursor-pointer overflow-hidden self-center focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
        >
          <ResilientImage
            src={imageSrc}
            alt={brandName}
            fallbackTitle={brandName}
            loading="eager"
            className="w-full h-full object-contain"
          />
        </div>

        {/* Right: Clean editorial promotion details panel */}
        <div className="flex flex-col justify-between gap-5 p-6 xl:p-8 min-w-0 bg-gradient-to-br from-surface via-surface to-bg">
          <div className="space-y-3 min-w-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0 text-xs font-semibold uppercase tracking-wider text-accent-ink">
                <span className="truncate">{typeLabel}</span>
                {current.city && (
                  <>
                    <span aria-hidden="true" className="text-border-strong">
                      &middot;
                    </span>
                    <span className="inline-flex items-center gap-1 normal-case tracking-normal font-medium text-text-secondary truncate">
                      <Icon icon={MapPin} size="sm" className="text-accent" />
                      <span className="truncate">{current.city}</span>
                    </span>
                  </>
                )}
              </div>

              {count > 1 && (
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Previous promotion"
                    className="w-8 h-8 rounded-full border border-border bg-surface hover:border-primary hover:text-primary text-text-secondary flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Icon icon={ChevronLeft} size="sm" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Next promotion"
                    className="w-8 h-8 rounded-full border border-border bg-surface hover:border-primary hover:text-primary text-text-secondary flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Icon icon={ChevronRight} size="sm" />
                  </button>
                </div>
              )}
            </div>

            <h2 className="font-heading text-2xl xl:text-[28px] font-bold text-primary leading-tight line-clamp-2">
              {brandName}
            </h2>

            {tagline && (
              <p className="text-base font-medium text-text-primary leading-snug line-clamp-2">
                {tagline}
              </p>
            )}

            {distinctDescription && (
              <p className="text-sm text-text-secondary leading-relaxed line-clamp-3">
                {distinctDescription}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-1 text-xs text-text-secondary">
              {contactText && (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Icon icon={Phone} size="sm" className="text-primary" />
                  <span className="truncate max-w-[220px]">{contactText}</span>
                </span>
              )}
              {current.endDate && (
                <span className="tabular-nums">
                  Active until {formatReadableDate(current.endDate, lang)}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-border/80">
            <div className="flex flex-wrap items-center gap-2.5">
              {destinationUrl ? (
                <button
                  type="button"
                  onClick={() => {
                    setUserInteracted(true);
                    setPendingExternalBanner(current);
                  }}
                  className="h-10 px-5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <span>Visit Website</span>
                  <Icon icon={ExternalLink} size="sm" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onBannerClick(current)}
                  className="h-10 px-5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <span>Learn More</span>
                  <Icon icon={ArrowRight} size="sm" />
                </button>
              )}

              {destinationUrl && (
                <button
                  type="button"
                  onClick={() => onBannerClick(current)}
                  className="h-10 px-4 rounded-xl border border-border bg-surface hover:border-primary/50 hover:text-primary text-sm font-semibold text-text-primary inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
                >
                  <span>Details</span>
                  <Icon icon={ArrowRight} size="sm" />
                </button>
              )}
            </div>

            {count > 1 && (
              <div
                role="tablist"
                aria-label="Promotion slides"
                className="flex items-center gap-1.5 shrink-0"
              >
                {banners.map((b, idx) => {
                  const isActive = idx === safeIndex;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-label={`Slide ${idx + 1} of ${count}`}
                      onClick={() => goTo(idx)}
                      className={`h-2 rounded-full cursor-pointer transition-all ${
                        isActive
                          ? 'w-6 bg-primary'
                          : 'w-2 bg-border-strong hover:bg-primary/50'
                      }`}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      <ExternalLinkNoticeDialog
        open={Boolean(pendingExternalBanner)}
        url={
          pendingExternalBanner
            ? sanitizeHttpsPromotionUrl(pendingExternalBanner.linkUrl) || ''
            : ''
        }
        brandName={
          pendingExternalBanner ? resolveBannerBrandName(pendingExternalBanner) : ''
        }
        title={t.ads.leavingAppTitle}
        message={t.ads.leavingAppMessage}
        cancelLabel={t.ads.leavingAppCancel}
        continueLabel={t.ads.leavingAppContinue}
        onCancel={() => setPendingExternalBanner(null)}
        onConfirm={() => setPendingExternalBanner(null)}
      />
    </>
  );
}

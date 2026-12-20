import { useState } from 'react';
import {
  Building2,
  Calendar,
  Check,
  ExternalLink,
  Landmark,
  MapPin,
  Phone,
  Share2,
} from 'lucide-react';
import type { LanguageCode, PromotionalBanner } from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { ResilientImage } from './CategoryIcon';
import { PeekCarousel } from './PeekCarousel';
import { formatReadableDate, sanitizeExternalBannerUrl } from '../utils/formatters';
import { buildAbsoluteDetailUrl } from '../utils/routing';

interface PromoCarouselProps {
  banners: PromotionalBanner[];
  lang: LanguageCode;
  onBannerClick: (banner: PromotionalBanner) => void;
}

const MAX_HOME_BANNERS = 5;

function PromoSlideMedia({
  mobileSrc,
  desktopSrc,
  alt,
  title,
  isFirst,
  hasLink,
}: {
  mobileSrc: string;
  desktopSrc?: string;
  alt: string;
  title: string;
  isFirst: boolean;
  hasLink: boolean;
}) {
  const [failed, setFailed] = useState(false);

  if (failed || (!mobileSrc && !desktopSrc)) {
    return (
      <div className="w-full h-full bg-gradient-to-br from-[#075B45] via-[#054635] to-[#043D2E] islamic-lattice-bg flex flex-col items-center justify-center p-4 text-center">
        <Landmark className="w-7 h-7 text-[#BD984B] mb-1.5" />
        <span className="text-xs font-medium text-[#FAF7F0]/95 line-clamp-2 max-w-[220px]">
          {title}
        </span>
      </div>
    );
  }

  return (
    <picture className="w-full h-full block">
      {desktopSrc && desktopSrc !== mobileSrc && (
        <source media="(min-width: 768px)" srcSet={desktopSrc} />
      )}
      <img
        src={mobileSrc || desktopSrc}
        alt={alt}
        loading="eager"
        decoding="async"
        fetchPriority={isFirst ? 'high' : 'auto'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover object-center transition-transform duration-500 ${
          hasLink ? 'group-hover:scale-[1.02]' : ''
        }`}
      />
    </picture>
  );
}

export function PromoCarousel({ banners, lang, onBannerClick }: PromoCarouselProps) {
  const t = TRANSLATIONS[lang];
  const visibleBanners = banners.slice(0, MAX_HOME_BANNERS);

  if (visibleBanners.length === 0) return null;

  const getTypeLabel = (banner: PromotionalBanner) => {
    if (banner.type === 'sponsored') return t.home.sponsored;
    if (banner.type === 'announcement') return t.home.announcement;
    return t.home.communityGraphic;
  };

  return (
    <PeekCarousel
      items={visibleBanners}
      variant="banner"
      cardWidth="88%"
      desktopCardWidth="100%"
      gap={12}
      desktopGap={0}
      scalable={false}
      showDots
      autoPlay
      autoPlayIntervalMs={5000}
      showViewAll={false}
      ariaLabel="Community Highlights and Promotions"
      previousLabel="Previous banner"
      nextLabel="Next banner"
      renderItem={(banner, idx, { shouldSuppressClick }) => {
        const destinationUrl = sanitizeExternalBannerUrl(banner.linkUrl);
        const mobileSrc = banner.mobileImageUrl || banner.imageUrl;
        const desktopSrc = banner.desktopImageUrl;
        const trimmedBiz = banner.businessName?.trim() || '';
        const trimmedTitle = banner.title?.trim() || '';
        const trimmedSubtitle = banner.subtitle?.trim() || '';

        const brandLine = trimmedBiz || trimmedTitle;
        const offerLine =
          trimmedSubtitle || (trimmedBiz && trimmedTitle !== trimmedBiz ? trimmedTitle : '');

        const slideInner = (
          <>
            <PromoSlideMedia
              mobileSrc={mobileSrc}
              desktopSrc={desktopSrc}
              alt={banner.title}
              title={banner.title}
              isFirst={idx === 0}
              hasLink={Boolean(destinationUrl)}
            />

            {/* Subtle dark overlay across image for clear contrast */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/25 pointer-events-none" />

            {/* Top-left Sponsored / Type Label */}
            <div className="absolute top-[10px] left-[10px] sm:top-[14px] sm:left-[16px] pointer-events-none z-10">
              <span className="inline-flex items-center px-[8px] py-[3px] rounded-md bg-black/60 backdrop-blur-[2px] border border-white/15 text-[0.6875rem] sm:text-xs font-semibold text-[#FAF7F0] tracking-wide leading-tight">
                {getTypeLabel(banner)}
              </span>
            </div>

            {/* Bottom 30% Overlay: Brand Name + 1-Line Offer */}
            <div className="absolute inset-x-0 bottom-0 min-h-[30%] flex flex-col justify-end px-[14px] pb-[12px] pt-[16px] sm:px-[20px] sm:pb-[16px] lg:px-[24px] pointer-events-none z-10 bg-gradient-to-t from-black/75 via-black/45 to-transparent">
              <div className="flex items-center gap-[6px] min-w-0 max-w-2xl">
                <h2 className="text-[0.9375rem] sm:text-lg lg:text-xl font-bold text-[#FAF7F0] leading-snug line-clamp-1">
                  {brandLine}
                </h2>
                {destinationUrl && (
                  <ExternalLink
                    className="w-[0.875rem] h-[0.875rem] sm:w-4 sm:h-4 text-[#BD984B] shrink-0"
                    aria-hidden="true"
                  />
                )}
              </div>
              {offerLine && (
                <p className="mt-[2px] text-[0.75rem] sm:text-sm text-[#FAF7F0]/90 leading-snug line-clamp-1 max-w-2xl">
                  {offerLine}
                </p>
              )}
            </div>
          </>
        );

        const boxSizeClasses =
          'relative aspect-square max-h-[340px] w-full md:aspect-auto md:max-h-none md:h-[195px] lg:h-[225px] block';

        return (
          <div className="w-full rounded-2xl md:rounded-none overflow-hidden border border-[#BD984B]/45 md:border-0 bg-[#043D2E] shadow-sm md:shadow-none">
            {destinationUrl ? (
              <a
                href={destinationUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => {
                  if (shouldSuppressClick()) {
                    e.preventDefault();
                    return;
                  }
                  onBannerClick(banner);
                }}
                aria-label={`${brandLine} — opens external link in new tab`}
                className={`${boxSizeClasses} cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#BD984B]`}
              >
                {slideInner}
              </a>
            ) : (
              <div className={boxSizeClasses}>{slideInner}</div>
            )}
          </div>
        );
      }}
    />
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
            src={banner.desktopImageUrl || banner.mobileImageUrl || banner.imageUrl}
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

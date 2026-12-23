import { useState } from 'react';
import {
  Building2,
  Calendar,
  Check,
  ExternalLink,
  MapPin,
  Share2,
} from 'lucide-react';
import type { LanguageCode, PromotionalBanner } from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { ResilientImage } from './CategoryIcon';
import { PeekCarousel } from './PeekCarousel';
import { ExternalLinkNoticeDialog } from './ExternalLinkNoticeDialog';
import { SponsoredBannerCard } from './SponsoredBannerCard';
import { formatReadableDate } from '../utils/formatters';
import {
  resolveBannerBrandName,
  resolveBannerImageSrc,
  resolveBannerTagline,
  sanitizeHttpsPromotionUrl,
} from '../utils/promotionHelpers';
import { buildAbsoluteDetailUrl } from '../utils/routing';
import { Card, Heading, Icon, InfoRow, Text } from './ui';

interface PromoCarouselProps {
  banners: PromotionalBanner[];
  lang: LanguageCode;
  onBannerClick: (banner: PromotionalBanner) => void;
}

const MAX_HOME_BANNERS = 5;

export function PromoCarousel({ banners, lang, onBannerClick }: PromoCarouselProps) {
  const t = TRANSLATIONS[lang];
  const visibleBanners = banners.slice(0, MAX_HOME_BANNERS);
  const [pendingExternalBanner, setPendingExternalBanner] = useState<{
    banner: PromotionalBanner;
    url: string;
    brandName: string;
  } | null>(null);

  if (visibleBanners.length === 0) return null;

  const getTypeLabel = (banner: PromotionalBanner) => {
    if (banner.type === 'sponsored') return t.home.sponsored;
    if (banner.type === 'announcement') return t.home.announcement;
    return t.home.communityGraphic;
  };

  return (
    <>
      <PeekCarousel
        items={visibleBanners}
        variant="banner"
        cardWidth="88%"
        desktopCardWidth="34%"
        gap={12}
        desktopGap={16}
        scalable={false}
        showDots
        autoPlay
        autoPlayIntervalMs={5000}
        showViewAll={false}
        ariaLabel="Community Highlights and Promotions"
        previousLabel="Previous banner"
        nextLabel="Next banner"
        renderItem={(banner, idx, { shouldSuppressClick }) => {
          const destinationUrl = sanitizeHttpsPromotionUrl(banner.linkUrl);
          const brandName = resolveBannerBrandName(banner);
          const tagline = resolveBannerTagline(banner);
          const imageSrc = resolveBannerImageSrc(banner);

          return (
            <SponsoredBannerCard
              imageUrl={imageSrc}
              brandName={brandName}
              tagline={tagline}
              sponsoredLabel={getTypeLabel(banner)}
              placeholderTitle={brandName || t.home.sponsored}
              isFirst={idx === 0}
              hasLink={Boolean(destinationUrl)}
              onClick={
                destinationUrl
                  ? () => {
                      if (shouldSuppressClick()) return;
                      setPendingExternalBanner({
                        banner,
                        url: destinationUrl,
                        brandName,
                      });
                    }
                  : undefined
              }
            />
          );
        }}
      />

      <ExternalLinkNoticeDialog
        open={Boolean(pendingExternalBanner)}
        url={pendingExternalBanner?.url || ''}
        brandName={pendingExternalBanner?.brandName || ''}
        title={t.ads.leavingAppTitle}
        message={t.ads.leavingAppMessage}
        cancelLabel={t.ads.leavingAppCancel}
        continueLabel={t.ads.leavingAppContinue}
        onCancel={() => setPendingExternalBanner(null)}
        onConfirm={() => {
          if (pendingExternalBanner) {
            onBannerClick(pendingExternalBanner.banner);
          }
          setPendingExternalBanner(null);
        }}
      />
    </>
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
  const [externalNoticeOpen, setExternalNoticeOpen] = useState(false);

  const brandName = resolveBannerBrandName(banner);
  const tagline = resolveBannerTagline(banner);
  const imageSrc = resolveBannerImageSrc(banner);
  const destinationUrl = sanitizeHttpsPromotionUrl(banner.linkUrl);

  const typeLabel =
    banner.type === 'sponsored'
      ? t.home.sponsored
      : banner.type === 'announcement'
      ? t.home.announcement
      : t.home.communityGraphic;

  const handleShare = async () => {
    const shareUrl = buildAbsoluteDetailUrl('banner', banner.id);
    const text = `${brandName}${banner.city ? ` (${banner.city})` : ''}`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: brandName, text, url: shareUrl });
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
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-3">
        <button
          type="button"
          onClick={handleShare}
          className="min-h-12 px-4 rounded-xl bg-surface border border-border ds-btn-text text-primary hover:bg-surface-subtle inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
        >
          {shareCopied ? (
            <>
              <Icon icon={Check} size="md" />
              <span>{t.actions.linkCopied}</span>
            </>
          ) : (
            <>
              <Icon icon={Share2} size="md" />
              <span>{t.actions.share}</span>
            </>
          )}
        </button>
      </div>

      <Card noPadding className="overflow-hidden lg:grid lg:grid-cols-[minmax(320px,420px)_1fr] lg:items-stretch">
        <div className="relative aspect-square max-w-md lg:max-w-none mx-auto w-full bg-primary-deep lg:self-center">
          <ResilientImage
            src={imageSrc}
            alt={brandName}
            fallbackTitle={brandName}
            className="w-full h-full object-contain"
          />
          <div className="lg:hidden absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
          <div className="absolute top-3 left-3">
            <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-black/65 border border-white/20 ds-caption font-semibold text-bg">
              {typeLabel}
            </span>
          </div>
          <div className="lg:hidden absolute inset-x-0 bottom-0 p-4 sm:p-6 space-y-1">
            <Heading level={1} className="text-bg">
              {brandName}
            </Heading>
            {tagline && (
              <Text variant="label" className="text-bg/90">
                {tagline}
              </Text>
            )}
          </div>
        </div>

        <div className="p-4 sm:p-6 lg:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-6">
            <div className="hidden lg:block space-y-2 pb-4 border-b border-border">
              <Text variant="caption" className="font-semibold uppercase tracking-wider text-accent-ink">
                {typeLabel}
              </Text>
              <Heading level={1} tone="primary">
                {brandName}
              </Heading>
              {tagline && (
                <Text variant="body" tone="muted">
                  {tagline}
                </Text>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-4 pt-2 lg:pt-0">
              <InfoRow
                icon={Calendar}
                label="Campaign Dates"
                value={`${formatReadableDate(banner.startDate, lang)} – ${formatReadableDate(banner.endDate, lang)}`}
                singleLineLabel
              />

              <InfoRow
                icon={MapPin}
                label={t.ads.cityLabel}
                value={banner.city}
                singleLineLabel
              />

              <InfoRow
                icon={Building2}
                label={t.ads.brandName}
                value={brandName}
                singleLineLabel
              />
            </div>
          </div>

          {destinationUrl && (
            <div className="pt-4 border-t border-border flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setExternalNoticeOpen(true)}
                className="min-h-12 px-5 rounded-xl bg-primary text-bg ds-btn-text hover:bg-primary-hover inline-flex items-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
              >
                <span>{t.ads.leavingAppContinue}</span>
                <Icon icon={ExternalLink} size="md" />
              </button>
            </div>
          )}
        </div>
      </Card>

      <ExternalLinkNoticeDialog
        open={externalNoticeOpen}
        url={destinationUrl || ''}
        brandName={brandName}
        title={t.ads.leavingAppTitle}
        message={t.ads.leavingAppMessage}
        cancelLabel={t.ads.leavingAppCancel}
        continueLabel={t.ads.leavingAppContinue}
        onCancel={() => setExternalNoticeOpen(false)}
        onConfirm={() => setExternalNoticeOpen(false)}
      />
    </div>
  );
}

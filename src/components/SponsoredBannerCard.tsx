import { useEffect, useState } from 'react';
import { ExternalLink, Landmark } from 'lucide-react';
import { Icon } from './ui';
import { PROMOTION_BRAND_MAX_LEN, PROMOTION_TAGLINE_MAX_LEN } from '../utils/promotionHelpers';

export interface SponsoredBannerCardProps {
  imageUrl?: string;
  brandName: string;
  tagline?: string;
  sponsoredLabel: string;
  placeholderTitle?: string;
  placeholderSubtitle?: string;
  isFirst?: boolean;
  hasLink?: boolean;
  onClick?: () => void;
  className?: string;
  ariaLabel?: string;
  /** Preview mode keeps fixed 1:1 square container centered nicely */
  preview?: boolean;
}

/**
 * Single shared Sponsored Banner component used identically by:
 * - Home carousel (PromoCarousel)
 * - Business Promotion form live preview (PromoteBusinessPage)
 * - Admin Banners & Promotions previews
 */
export function SponsoredBannerCard({
  imageUrl,
  brandName,
  tagline,
  sponsoredLabel,
  placeholderTitle = 'Brand Name',
  placeholderSubtitle,
  isFirst = false,
  hasLink = false,
  onClick,
  className = '',
  ariaLabel,
  preview = false,
}: SponsoredBannerCardProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  const cleanBrand = (brandName || '').trim().slice(0, PROMOTION_BRAND_MAX_LEN);
  const cleanTagline = (tagline || '').replace(/\s+/g, ' ').trim().slice(0, PROMOTION_TAGLINE_MAX_LEN);
  const displayBrand = cleanBrand || placeholderTitle;
  const hasImage = Boolean(imageUrl && imageUrl.trim() && !failed);

  const inner = (
    <>
      {hasImage ? (
        <img
          src={imageUrl}
          alt={displayBrand}
          loading={isFirst ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={isFirst ? 'high' : 'auto'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover object-center transition-transform duration-500 ${
            hasLink && !preview ? 'group-hover:scale-[1.02]' : ''
          }`}
        />
      ) : (
        <div className="w-full h-full bg-gradient-to-br from-primary via-primary-hover to-primary-deep islamic-lattice-bg flex flex-col items-center justify-center p-4 text-center">
          <Icon
            icon={Landmark}
            size="md"
            box
            boxTone="muted"
            className="mb-2 border-accent/40 text-accent bg-primary-deep/60"
          />
          <span className="ds-caption font-medium text-bg/90 line-clamp-2 max-w-[14rem]">
            {placeholderSubtitle || displayBrand}
          </span>
        </div>
      )}

      {/* Dark contrast overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-black/25 pointer-events-none" />

      {/* Top-left Sponsored label */}
      <div className="absolute top-3 left-3 pointer-events-none z-10">
        <span className="inline-flex items-center px-2.5 py-1 rounded-lg bg-black/65 backdrop-blur-xs border border-white/20 ds-caption font-semibold text-bg tracking-wide leading-none">
          {sponsoredLabel}
        </span>
      </div>

      {/* Bottom-left Brand name + optional 1-line tagline over dark overlay */}
      <div className="absolute inset-x-0 bottom-0 flex flex-col justify-end px-4 pb-3.5 pt-8 pointer-events-none z-10 bg-gradient-to-t from-black/80 via-black/45 to-transparent">
        <div className="flex items-center gap-2 min-w-0">
          <span className="ds-h3 text-bg line-clamp-1">
            {displayBrand}
          </span>
          {hasLink && (
            <Icon icon={ExternalLink} size="sm" className="text-accent shrink-0" />
          )}
        </div>
        {cleanTagline && (
          <p className="mt-0.5 ds-label text-bg/90 line-clamp-1 font-normal">
            {cleanTagline}
          </p>
        )}
      </div>
    </>
  );

  const frameClasses = `relative w-full aspect-square overflow-hidden rounded-2xl border border-border bg-primary-deep shadow-sm block ${className}`.trim();

  if (onClick && !preview) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel || `${displayBrand} — ${sponsoredLabel}`}
        className={`${frameClasses} text-left cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
      >
        {inner}
      </button>
    );
  }

  return (
    <div className={frameClasses} aria-label={ariaLabel}>
      {inner}
    </div>
  );
}

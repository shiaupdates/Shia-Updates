import { useEffect, useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import type { LanguageCode } from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { shareListingWithPhoto, type ListingSharePayload } from '../utils/shareListing';
import { Icon } from './ui';

export const AR_INNA_LILLAHI = 'إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ';

interface InteqalStripProps {
  payload: ListingSharePayload;
  lang: LanguageCode;
  showShare?: boolean;
  className?: string;
}

/**
 * Reusable mourning footer strip for Inteqal and Esal E Sawab cards & detail pages.
 * Uses mourning slate token, Noto Kufi Arabic (line-height 1.8), rem-scaled Icon (16px/1rem),
 * and maintains a 48px minimum tap target for Share.
 */
export function InteqalStrip({
  payload,
  lang,
  showShare = true,
  className = '',
}: InteqalStripProps) {
  const t = TRANSLATIONS[lang];
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    <div
      className={`bg-mourning text-mourning-surface border-t border-mourning-muted/40 flex items-center justify-between shrink-0 rounded-b-2xl relative overflow-visible ${className}`}
    >
      <div className="flex-1 min-w-0 px-3 py-1.5 flex items-center">
        <span
          dir="rtl"
          lang="ar"
          className="font-arabic inteqal-strip-dua text-mourning-surface/90"
        >
          {AR_INNA_LILLAHI}
        </span>
      </div>

      {showShare && (
        <button
          type="button"
          data-compact-icon="true"
          aria-label={copied ? t.actions.linkCopied : t.actions.share}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            void shareListingWithPhoto({
              payload,
              onCopied: () => setCopied(true),
            });
          }}
          className="relative shrink-0 self-stretch py-1.5 px-3.5 inline-flex items-center justify-center gap-1.5 bg-mourning-surface/10 hover:bg-mourning-surface/20 active:bg-mourning-surface/25 border-s border-mourning-surface/15 rounded-ee-2xl ds-label font-semibold text-mourning-surface cursor-pointer transition-colors whitespace-nowrap before:content-[''] before:absolute before:inset-x-0 before:bottom-0 before:h-12"
        >
          <Icon icon={copied ? Check : Share2} size="sm" />
          <span>{copied ? t.actions.linkCopied : t.actions.share}</span>
        </button>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import type { LanguageCode } from '../types';
import { TRANSLATIONS } from '../i18n/translations';
import { shareListingWithPhoto, type ListingSharePayload } from '../utils/shareListing';

export const AR_INNA_LILLAHI = 'إِنَّا لِلَّهِ وَإِنَّا إِلَيْهِ رَاجِعُونَ';

interface InteqalStripProps {
  payload: ListingSharePayload;
  lang: LanguageCode;
  showShare?: boolean;
  className?: string;
}

/**
 * Reusable mourning footer strip for Inteqal and Esal E Sawab cards & detail pages.
 * Visually compact on mobile (~38px, 20% shorter than the previous 48px bar) while
 * keeping the Share button's touch target at least 48px tall.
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
      className={`bg-[#1F2937] text-slate-100 border-t border-slate-700/80 flex items-center justify-between min-h-[38px] sm:min-h-[44px] shrink-0 rounded-b-2xl relative ${className}`}
    >
      <div className="flex-1 min-w-0 px-3 sm:px-4 py-1 flex items-center">
        <span
          dir="rtl"
          lang="ar"
          className="font-arabic inteqal-strip-dua font-medium text-slate-200"
        >
          {AR_INNA_LILLAHI}
        </span>
      </div>

      {showShare && (
        <button
          type="button"
          data-compact-icon="true"
          aria-label={copied ? t.actions.linkCopied : 'Share'}
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            void shareListingWithPhoto({
              payload,
              onCopied: () => setCopied(true),
            });
          }}
          className="relative shrink-0 self-stretch min-h-[38px] sm:min-h-[44px] px-3 sm:px-4 inline-flex items-center justify-center gap-1.5 bg-white/10 hover:bg-white/20 active:bg-white/25 border-l border-white/15 rounded-br-2xl text-xs font-semibold text-white cursor-pointer transition-colors whitespace-nowrap before:content-[''] before:absolute before:-top-[10px] before:inset-x-0 before:bottom-0"
        >
          {copied ? (
            <Check className="w-4 h-4 shrink-0" />
          ) : (
            <Share2 className="w-4 h-4 shrink-0" />
          )}
          <span>Share</span>
        </button>
      )}
    </div>
  );
}

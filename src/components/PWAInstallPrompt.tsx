import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { LanguageCode } from '../types';
import { getTranslations } from '../i18n/translations';
import { Icon } from './ui';

interface PWAInstallPromptProps {
  hidden?: boolean;
  lang?: LanguageCode;
}

export function PWAInstallPrompt({ hidden = false, lang = 'en' }: PWAInstallPromptProps) {
  const t = getTranslations(lang);
  const { isInstalled, isInstallable, isIOS, dismissed, promptInstall, dismiss } = usePWAInstall();
  const [showManualSteps, setShowManualSteps] = useState(false);
  const [installing, setInstalling] = useState(false);

  if (hidden || isInstalled || dismissed) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      setInstalling(true);
      try {
        const res = await promptInstall();
        if (!res.triggered) {
          setShowManualSteps(true);
        }
      } finally {
        setInstalling(false);
      }
      return;
    }
    setShowManualSteps((prev) => !prev);
  };

  return (
    <aside
      aria-label="Install Shia Updates"
      data-testid="pwa-install-prompt"
      className="fixed left-1/2 -translate-x-1/2 bottom-[4.75rem] z-35 w-[calc(100%-1.5rem)] max-w-md bg-surface border border-accent/55 rounded-2xl shadow-[0_12px_32px_-8px_rgba(7,91,69,0.28)] px-3.5 py-2.5"
    >
      <div className="flex items-center gap-3">
        <img
          src="/pwa-192x192.png"
          alt="Shia Updates"
          width={40}
          height={40}
          className="w-10 h-10 rounded-xl border border-accent/40 shrink-0 object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-sm font-bold text-primary leading-tight truncate">
            Shia Updates
          </p>
          <p className="text-xs sm:text-xs text-text-secondary leading-snug truncate">
            {lang === 'hi'
              ? 'होम स्क्रीन से आसानी से खोलें'
              : lang === 'ur'
              ? 'ہوم اسکرین سے آسانی سے کھولیں'
              : lang === 'hinglish'
              ? 'Home screen par asani se kholein'
              : 'Quick access from your home screen'}
          </p>
        </div>
        <button
          type="button"
          disabled={installing}
          onClick={() => void handleInstallClick()}
          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-primary hover:bg-primary-hover text-bg text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors disabled:opacity-60"
        >
          <Icon icon={Download} size="sm" />
          <span>{t.commonMisc.installButton}</span>
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close install prompt"
          title={t.commonMisc.closeButton}
          className="w-8 h-8 min-w-[32px] min-h-[32px] rounded-full hover:bg-surface-subtle text-text-secondary flex items-center justify-center shrink-0 cursor-pointer transition-colors"
        >
          <Icon icon={X} size="sm" />
        </button>
      </div>

      {showManualSteps && (
        <div className="mt-2.5 pt-2.5 border-t border-border flex items-start justify-between gap-2 text-xs sm:text-xs text-text-primary">
          <p className="leading-relaxed">
            {isIOS ? (
              <span className="inline-flex flex-wrap items-center gap-1">
                <span>{t.commonMisc.safariHintPrefix}</span>
                <Icon icon={Share} size="sm" className="text-primary inline" />
                <span>{t.commonMisc.safariHintSteps}</span>
              </span>
            ) : (
              <span>
                Menu (<strong>⋮</strong>) → <strong>&ldquo;Install app&rdquo;</strong> ·{' '}
                {t.commonMisc.androidHintAddHome}
              </span>
            )}
          </p>
          <button
            type="button"
            onClick={dismiss}
            className="px-2.5 py-1 rounded-lg bg-bg border border-accent/40 text-xs font-semibold text-primary shrink-0 cursor-pointer hover:bg-surface-subtle"
          >
            {t.contactPrivacy.gotIt}
          </button>
        </div>
      )}
    </aside>
  );
}

import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallPromptProps {
  hidden?: boolean;
}

export function PWAInstallPrompt({ hidden = false }: PWAInstallPromptProps) {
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
      className="fixed left-1/2 -translate-x-1/2 bottom-[4.75rem] z-35 w-[calc(100%-1.5rem)] max-w-md bg-[#FFFDF8] border border-[#BD984B]/55 rounded-2xl shadow-[0_12px_32px_-8px_rgba(7,91,69,0.28)] px-3.5 py-2.5"
    >
      <div className="flex items-center gap-3">
        <img
          src="/pwa-192x192.png"
          alt="Shia Updates"
          width={40}
          height={40}
          className="w-10 h-10 rounded-xl border border-[#BD984B]/40 shrink-0 object-cover"
        />
        <div className="min-w-0 flex-1">
          <p className="text-xs sm:text-sm font-bold text-[#075B45] leading-tight truncate">
            Shia Updates
          </p>
          <p className="text-[11px] sm:text-xs text-[#4E5B61] leading-snug truncate">
            Home screen par asani se kholein
          </p>
        </div>
        <button
          type="button"
          disabled={installing}
          onClick={() => void handleInstallClick()}
          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#075B45] hover:bg-[#054635] text-[#FAF7F0] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors disabled:opacity-60"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>Install karein</span>
        </button>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Close install prompt"
          title="Band karein"
          className="w-8 h-8 min-w-[32px] min-h-[32px] rounded-full hover:bg-[#EFECE2] text-[#4E5B61] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {showManualSteps && (
        <div className="mt-2.5 pt-2.5 border-t border-[#E5DFCF] flex items-start justify-between gap-2 text-[11px] sm:text-xs text-[#263238]">
          <p className="leading-relaxed">
            {isIOS ? (
              <span className="inline-flex flex-wrap items-center gap-1">
                <span>Safari mein</span>
                <Share className="w-3.5 h-3.5 text-[#075B45] inline shrink-0" />
                <span>Share par tap karein aur <strong>&ldquo;Add to Home Screen&rdquo;</strong> chunein.</span>
              </span>
            ) : (
              <span>
                Browser menu (<strong>⋮</strong>) kholein aur <strong>&ldquo;Install app&rdquo;</strong> ya{' '}
                <strong>&ldquo;Add to Home screen&rdquo;</strong> chunein.
              </span>
            )}
          </p>
          <button
            type="button"
            onClick={dismiss}
            className="px-2.5 py-1 rounded-lg bg-[#FAF7F0] border border-[#BD984B]/40 text-[11px] font-semibold text-[#075B45] shrink-0 cursor-pointer hover:bg-[#F2ECE0]"
          >
            Theek hai
          </button>
        </div>
      )}
    </aside>
  );
}

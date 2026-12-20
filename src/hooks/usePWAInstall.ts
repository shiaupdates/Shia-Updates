import { useCallback, useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt: () => Promise<void>;
}

const PWA_INSTALL_DISMISSED_KEY = 'shia_updates_pwa_install_dismissed_v1';

function detectStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  const nav = navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true
  );
}

function detectIsIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  );
}

function readInitialDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(PWA_INSTALL_DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
}

function persistDismissed(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PWA_INSTALL_DISMISSED_KEY, '1');
  } catch {
    // Ignore storage quota errors
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() => {
    if (typeof window === 'undefined') return null;
    const early = (window as unknown as { __shiaDeferredInstallPrompt?: BeforeInstallPromptEvent })
      .__shiaDeferredInstallPrompt;
    return early || null;
  });
  const [isInstalled, setIsInstalled] = useState<boolean>(detectStandaloneMode);
  const [dismissed, setDismissed] = useState<boolean>(readInitialDismissed);
  const [isIOS] = useState<boolean>(detectIsIOS);

  useEffect(() => {
    const syncEarlyPrompt = () => {
      const early = (window as unknown as { __shiaDeferredInstallPrompt?: BeforeInstallPromptEvent })
        .__shiaDeferredInstallPrompt;
      if (early) {
        setDeferredPrompt(early);
      }
    };

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const bip = e as BeforeInstallPromptEvent;
      (window as unknown as { __shiaDeferredInstallPrompt?: BeforeInstallPromptEvent }).__shiaDeferredInstallPrompt =
        bip;
      setDeferredPrompt(bip);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
      (window as unknown as { __shiaDeferredInstallPrompt?: BeforeInstallPromptEvent }).__shiaDeferredInstallPrompt =
        undefined;
      persistDismissed();
      setDismissed(true);
    };

    const mediaQuery = window.matchMedia('(display-mode: standalone)');
    const handleDisplayModeChange = (ev: MediaQueryListEvent) => {
      if (ev.matches) {
        setIsInstalled(true);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('shia-pwa-prompt-ready', syncEarlyPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery.addEventListener?.('change', handleDisplayModeChange);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('shia-pwa-prompt-ready', syncEarlyPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery.removeEventListener?.('change', handleDisplayModeChange);
    };
  }, []);

  const dismiss = useCallback(() => {
    persistDismissed();
    setDismissed(true);
  }, []);

  const promptInstall = useCallback(async (): Promise<{
    triggered: boolean;
    outcome?: 'accepted' | 'dismissed';
  }> => {
    if (!deferredPrompt) {
      return { triggered: false };
    }
    try {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      (window as unknown as { __shiaDeferredInstallPrompt?: BeforeInstallPromptEvent }).__shiaDeferredInstallPrompt =
        undefined;
      if (choice.outcome === 'accepted') {
        setIsInstalled(true);
      }
      persistDismissed();
      setDismissed(true);
      return { triggered: true, outcome: choice.outcome };
    } catch {
      return { triggered: false };
    }
  }, [deferredPrompt]);

  return {
    isInstalled,
    isInstallable: Boolean(deferredPrompt),
    isIOS,
    dismissed,
    promptInstall,
    dismiss,
  };
}

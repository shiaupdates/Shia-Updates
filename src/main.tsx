import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    (window as unknown as { __shiaDeferredInstallPrompt?: Event }).__shiaDeferredInstallPrompt = e;
    window.dispatchEvent(new CustomEvent('shia-pwa-prompt-ready'));
  });
  if ('serviceWorker' in navigator) {
    try {
      registerSW({ immediate: true });
    } catch {
      // Non-blocking fallback when service worker is unavailable
    }
  }
}

// Tier 1 Google Maps Platform quota & auth failure listeners (Demo Key defense)
(window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => {
  window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
};

const origConsoleError = console.error;
console.error = (...args: unknown[]) => {
  origConsoleError.apply(console, args);
  const msg = args.map((a) => String(a)).join(' ');
  if (
    msg.includes('OverQuotaMapError') ||
    (msg.includes('Google Maps') && msg.includes('Quota'))
  ) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
  }
  if (
    msg.includes('Quota limit exceeded') ||
    msg.includes('Free daily read units per project') ||
    msg.includes('resource-exhausted')
  ) {
    window.dispatchEvent(new CustomEvent('firestore-quota-exceeded'));
  }
};

async function resolveInitialMapsApiKey(): Promise<string> {
  const buildTimeKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
  if (buildTimeKey) return buildTimeKey;

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 1500);
    const res = await fetch('/api/maps/config', { signal: controller.signal });
    window.clearTimeout(timer);
    if (res.ok) {
      const data = (await res.json()) as { apiKey?: string };
      return (data.apiKey || '').trim();
    }
  } catch {
    // Non-blocking fallback when server config route is unavailable
  }
  return '';
}

void resolveInitialMapsApiKey().then((initialMapsApiKey) => {
  createRoot(document.getElementById('root')!).render(
    <ErrorBoundary>
      <App initialMapsApiKey={initialMapsApiKey} />
    </ErrorBoundary>
  );
});

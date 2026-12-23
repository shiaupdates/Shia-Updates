import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  BookOpen,
  Calendar,
  Compass,
  Flag,
  Flame,
  Heart,
  Landmark,
  Mic,
  Moon,
  Sparkles,
  Users,
  Utensils,
} from 'lucide-react';
import { Icon } from './ui';

export const AVAILABLE_CATEGORY_ICONS = [
  { id: 'mic', label: 'Majlis / Speaker' },
  { id: 'flag', label: 'Juloos / Banner' },
  { id: 'prayer_hands', label: 'Prayer / Dua Hands' },
  { id: 'book', label: 'Amaal / Quran' },
  { id: 'moon', label: 'Shabbedari / Sehri / Night' },
  { id: 'utensils', label: 'Iftar / Niyaz' },
  { id: 'grave', label: 'Inteqal / Grave' },
  { id: 'landmark', label: 'Imambargah / Mosque' },
  { id: 'users', label: 'Youth / Community' },
  { id: 'flame', label: 'Ashura / Vigil' },
  { id: 'sparkles', label: 'Eid / Celebration' },
  { id: 'compass', label: 'Compass / Qibla' },
  { id: 'heart', label: 'Charity / Support' },
  { id: 'calendar', label: 'General Gathering' },
];

export function CategoryIcon({
  iconName,
  className = 'ds-icon-sm',
}: {
  iconName: string;
  className?: string;
}) {
  const resolvedSize = className.includes('ds-icon-lg')
    ? 'lg'
    : className.includes('ds-icon-md')
      ? 'md'
      : 'sm';
  switch (iconName) {
    case 'mic':
      return <Icon icon={Mic} size={resolvedSize} className={className} />;
    case 'flag':
      return <Icon icon={Flag} size={resolvedSize} className={className} />;
    case 'prayer_hands':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M12 3v12" />
          <path d="M12 3c-1.5 0-2.2 1.8-2.6 4.5L7.5 14c-.4 1.2-1.5 2.4-3.5 3.8l2.8 3.2c1.8-1.4 3.4-3 4.4-4.8L12 15" />
          <path d="M12 3c1.5 0 2.2 1.8 2.6 4.5L16.5 14c.4 1.2 1.5 2.4 3.5 3.8l-2.8 3.2c-1.8-1.4-3.4-3-4.4-4.8L12 15" />
        </svg>
      );
    case 'grave':
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.75}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <path d="M4 20h16" />
          <path d="M6.5 20v-2a1 1 0 0 1 1-1h9a1 1 0 0 1 1 1v2" />
          <path d="M8.5 17V9a3.5 3.5 0 0 1 7 0v8" />
          <path d="M10.5 10h3" />
          <path d="M10.5 13h3" />
        </svg>
      );
    case 'compass':
      return <Icon icon={Compass} size={resolvedSize} className={className} />;
    case 'book':
      return <Icon icon={BookOpen} size={resolvedSize} className={className} />;
    case 'moon':
      return <Icon icon={Moon} size={resolvedSize} className={className} />;
    case 'utensils':
      return <Icon icon={Utensils} size={resolvedSize} className={className} />;
    case 'heart':
      return <Icon icon={Heart} size={resolvedSize} className={className} />;
    case 'landmark':
      return <Icon icon={Landmark} size={resolvedSize} className={className} />;
    case 'users':
      return <Icon icon={Users} size={resolvedSize} className={className} />;
    case 'flame':
      return <Icon icon={Flame} size={resolvedSize} className={className} />;
    case 'sparkles':
      return <Icon icon={Sparkles} size={resolvedSize} className={className} />;
    default:
      return <Icon icon={Calendar} size={resolvedSize} className={className} />;
  }
}

export function ResilientImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackTitle,
  loading = 'lazy',
  decoding = 'async',
  soberFallback = false,
}: {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  loading?: 'lazy' | 'eager';
  decoding?: 'async' | 'sync' | 'auto';
  soberFallback?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
  }, [src]);

  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [src]);

  if (!src || failed) {
    if (soberFallback) {
      return (
        <div className="w-full h-full bg-mourning-tint flex flex-col items-center justify-center p-3 text-center">
          <Icon icon={Landmark} size="lg" className="text-mourning-muted mb-1" />
          {fallbackTitle && (
            <span className="ds-caption font-medium text-mourning-muted line-clamp-2 max-w-[180px]">
              {fallbackTitle}
            </span>
          )}
        </div>
      );
    }
    return (
      <div className="w-full h-full bg-gradient-to-br from-primary via-primary-hover to-primary-deep islamic-lattice-bg flex flex-col items-center justify-center p-4 text-center">
        <Icon icon={Landmark} size="lg" className="text-bg/90 mb-1.5" />
        {fallbackTitle && (
          <span className="ds-caption font-medium text-bg/95 line-clamp-2 max-w-[200px]">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className="relative w-full h-full overflow-hidden">
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-slate-200"
        />
      )}
      <img
        ref={imgRef}
        src={src}
        alt={alt}
        loading={loading}
        decoding={decoding}
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        onError={() => setFailed(true)}
        className={`${className} transition-opacity duration-200 ${loaded ? 'opacity-100' : 'opacity-0'}`}
      />
    </div>
  );
}

export function LazyCarouselImage({
  src,
  alt,
  eager = false,
  draggable = false,
  className = 'w-full h-full object-cover',
  placeholderClassName = 'bg-primary-deep/10',
  scrollRootRef,
  rootMargin = '0px 360px 0px 360px',
  fallback,
  onError,
}: {
  src?: string;
  alt: string;
  eager?: boolean;
  draggable?: boolean;
  className?: string;
  placeholderClassName?: string;
  scrollRootRef?: RefObject<HTMLElement | null>;
  rootMargin?: string;
  fallback?: ReactNode;
  onError?: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [shouldLoad, setShouldLoad] = useState(
    () => eager || typeof IntersectionObserver === 'undefined'
  );
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
    setLoaded(false);
    if (eager || typeof IntersectionObserver === 'undefined') {
      setShouldLoad(true);
    }
  }, [src, eager]);

  useEffect(() => {
    if (shouldLoad || !containerRef.current || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const el = containerRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      {
        root: scrollRootRef?.current ?? null,
        rootMargin,
        threshold: 0.01,
      }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [shouldLoad, scrollRootRef, rootMargin]);

  useEffect(() => {
    if (shouldLoad && imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [shouldLoad, src]);

  if (!src || failed) {
    return fallback ? <>{fallback}</> : null;
  }

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden">
      {!loaded && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 ${placeholderClassName}`}
        />
      )}
      {shouldLoad && (
        <img
          ref={imgRef}
          src={src}
          alt={alt}
          draggable={draggable}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          fetchPriority={eager ? 'high' : 'auto'}
          referrerPolicy="no-referrer"
          onLoad={() => setLoaded(true)}
          onError={() => {
            setFailed(true);
            onError?.();
          }}
          className={`${className} transition-opacity duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
}

export function WomanHijabIcon({ className = 'ds-icon-sm' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Outer Hijab Hood & Shoulder Drape */}
      <path d="M6.4 15.4c-.3-1.4-.4-3.1-.4-5.1C6 6.2 8.6 3.4 12 3.4s6 2.8 6 6.9c0 2-.1 3.7-.4 5.1" />
      <path d="M4.8 20.6c.4-2.8 2.2-4.7 4.5-5.3L12 17.2l2.7-1.9c2.3.6 4.1 2.5 4.5 5.3" />
      {/* Inner Hijab Face Frame */}
      <path d="M12 6.4c-2 0-3.3 1.5-3.3 3.6 0 2.1 1.4 3.8 3.3 3.8s3.3-1.7 3.3-3.8c0-2.1-1.3-3.6-3.3-3.6Z" />
      {/* Chin / Under-Veil Fold */}
      <path d="M8.9 11.7c.7 1.7 1.8 2.5 3.1 2.5s2.4-.8 3.1-2.5" />
      {/* Subtle Eyes */}
      <circle cx="10.8" cy="9.7" r="0.45" fill="currentColor" stroke="none" />
      <circle cx="13.2" cy="9.7" r="0.45" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function ManBeardIcon({ className = 'ds-icon-sm' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      {/* Head & Hairline */}
      <path d="M8.3 9.2c0-2.8 1.6-4.8 3.7-4.8s3.7 2 3.7 4.8" />
      <path d="M8.5 7.9c1.1-.8 2.3-1.1 3.5-1.1s2.4.3 3.5 1.1" />
      {/* Full Beard Contour */}
      <path
        d="M8.3 10.6c0 3 1.6 5.5 3.7 5.5s3.7-2.5 3.7-5.5c-.6.8-1.4 1.2-2.3 1.3-.4.5-.9.8-1.4.8s-1-.3-1.4-.8c-.9-.1-1.7-.5-2.3-1.3Z"
        fill="currentColor"
        fillOpacity="0.22"
      />
      <path d="M8.3 9.2v1.4c0 3 1.6 5.5 3.7 5.5s3.7-2.5 3.7-5.5V9.2" />
      {/* Distinct Moustache */}
      <path d="M9.6 11.6c.7-.6 1.6-.6 2.4-.1.8-.5 1.7-.5 2.4.1" />
      {/* Subtle Eyes */}
      <circle cx="10.7" cy="9.2" r="0.45" fill="currentColor" stroke="none" />
      <circle cx="13.3" cy="9.2" r="0.45" fill="currentColor" stroke="none" />
      {/* Shoulders */}
      <path d="M5.4 20.6c.5-2.5 2.5-3.8 6.6-3.8s6.1 1.3 6.6 3.8" />
    </svg>
  );
}


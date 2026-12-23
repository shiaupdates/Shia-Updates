import { useCallback, useEffect, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw, X } from 'lucide-react';
import { Icon } from './ui';

interface PhotoLightboxModalProps {
  isOpen: boolean;
  src: string;
  alt: string;
  closeLabel?: string;
  onClose: () => void;
}

const MIN_SCALE = 1;
const MAX_SCALE = 4;

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function getTouchDistance(t1: React.Touch, t2: React.Touch): number {
  const dx = t1.clientX - t2.clientX;
  const dy = t1.clientY - t2.clientY;
  return Math.hypot(dx, dy);
}

/**
 * Full-screen photo viewer with pinch-to-zoom, pan when zoomed, double-tap toggle,
 * desktop +/-/reset controls, and accessible 48x48px close button.
 */
export function PhotoLightboxModal({
  isOpen,
  src,
  alt,
  closeLabel = 'Close',
  onClose,
}: PhotoLightboxModalProps) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const pinchRef = useRef<{ startDist: number; startScale: number } | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; originX: number; originY: number } | null>(null);
  const lastTapRef = useRef<number>(0);

  const resetZoom = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    resetZoom();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === '+' || e.key === '=') {
        setScale((prev) => clamp(Number((prev + 0.5).toFixed(2)), MIN_SCALE, MAX_SCALE));
      } else if (e.key === '-') {
        setScale((prev) => {
          const next = clamp(Number((prev - 0.5).toFixed(2)), MIN_SCALE, MAX_SCALE);
          if (next <= 1) setOffset({ x: 0, y: 0 });
          return next;
        });
      } else if (e.key === '0') {
        resetZoom();
      }
    };

    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', handleKey);
    };
  }, [isOpen, onClose, resetZoom]);

  if (!isOpen || !src) return null;

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      e.preventDefault();
      pinchRef.current = {
        startDist: getTouchDistance(e.touches[0], e.touches[1]),
        startScale: scale,
      };
      dragRef.current = null;
      return;
    }

    if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        if (scale > 1) {
          resetZoom();
        } else {
          setScale(2);
        }
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;

      if (scale > 1) {
        dragRef.current = {
          startX: e.touches[0].clientX,
          startY: e.touches[0].clientY,
          originX: offset.x,
          originY: offset.y,
        };
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchRef.current) {
      e.preventDefault();
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      if (pinchRef.current.startDist > 0) {
        const nextScale = clamp(
          pinchRef.current.startScale * (dist / pinchRef.current.startDist),
          MIN_SCALE,
          MAX_SCALE
        );
        setScale(nextScale);
        if (nextScale <= 1.02) {
          setOffset({ x: 0, y: 0 });
        }
      }
      return;
    }

    if (e.touches.length === 1 && dragRef.current && scale > 1) {
      e.preventDefault();
      const dx = e.touches[0].clientX - dragRef.current.startX;
      const dy = e.touches[0].clientY - dragRef.current.startY;
      const maxPan = 220 * (scale - 1);
      setOffset({
        x: clamp(dragRef.current.originX + dx, -maxPan, maxPan),
        y: clamp(dragRef.current.originY + dy, -maxPan, maxPan),
      });
    }
  };

  const handleTouchEnd = () => {
    pinchRef.current = null;
    dragRef.current = null;
    if (scale <= 1.02) {
      resetZoom();
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.35 : -0.35;
    setScale((prev) => {
      const next = clamp(Number((prev + delta).toFixed(2)), MIN_SCALE, MAX_SCALE);
      if (next <= 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      onClick={onClose}
      className="fixed inset-0 z-[100] bg-black/95 flex flex-col items-center justify-center touch-none select-none"
    >
      {/* Top Bar: Close + Zoom Controls (all >= 48x48px) */}
      <div
        className="w-full flex items-center justify-between gap-2 p-3 sm:p-4 z-10"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setScale((prev) => {
                const next = clamp(Number((prev - 0.5).toFixed(2)), MIN_SCALE, MAX_SCALE);
                if (next <= 1) setOffset({ x: 0, y: 0 });
                return next;
              })
            }
            disabled={scale <= MIN_SCALE}
            aria-label="Zoom out"
            className="w-12 h-12 min-w-12 min-h-12 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-40 text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <Icon icon={Minus} size="md" />
          </button>
          <button
            type="button"
            onClick={() =>
              setScale((prev) => clamp(Number((prev + 0.5).toFixed(2)), MIN_SCALE, MAX_SCALE))
            }
            disabled={scale >= MAX_SCALE}
            aria-label="Zoom in"
            className="w-12 h-12 min-w-12 min-h-12 rounded-full bg-white/15 hover:bg-white/25 disabled:opacity-40 text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <Icon icon={Plus} size="md" />
          </button>
          {scale > 1 && (
            <button
              type="button"
              onClick={resetZoom}
              aria-label="Reset zoom"
              className="w-12 h-12 min-w-12 min-h-12 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <Icon icon={RotateCcw} size="md" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="w-12 h-12 min-w-12 min-h-12 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition-colors"
        >
          <Icon icon={X} size="lg" />
        </button>
      </div>

      {/* Interactive Zoom Surface */}
      <div
        className="flex-1 w-full flex items-center justify-center overflow-hidden p-3 sm:p-6"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchEnd}
        onWheel={handleWheel}
        onClick={(e) => e.stopPropagation()}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          referrerPolicy="no-referrer"
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
            transformOrigin: 'center center',
          }}
          className="max-w-full max-h-full w-auto h-auto object-contain rounded-lg transition-transform duration-100 ease-out"
        />
      </div>
    </div>
  );
}

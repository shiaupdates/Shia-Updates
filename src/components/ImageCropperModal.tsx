import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Info, Move, RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '../types';

export type SupportedOutputImageFormat = 'image/jpeg' | 'image/png' | 'image/webp';
export type CroppedImageOrientationType = 'landscape' | 'portrait';

export interface CropAspectOption {
  id: string;
  label: string;
  width: number;
  height: number;
}

export interface CroppedImageResult {
  dataUrl: string;
  thumbnailDataUrl: string;
  thumbnailWidth: number;
  thumbnailHeight: number;
  thumbnailByteSize: number;
  imageType: CroppedImageOrientationType;
  blob: Blob;
  file: File;
  width: number;
  height: number;
  mimeType: SupportedOutputImageFormat;
  byteSize: number;
}

export interface ImageCropperModalProps {
  imageSrc: string;
  fileName: string;
  targetWidth?: number;
  targetHeight?: number;
  aspectRatio?: number;
  aspectPresets?: CropAspectOption[];
  cropShape?: 'rect' | 'round';
  outputFormat?: SupportedOutputImageFormat;
  compressionQuality?: number;
  minZoom?: number;
  maxZoom?: number;
  allowCropResize?: boolean;
  maxDataUrlLength?: number;
  maxByteSize?: number;
  thumbnailWidth?: number;
  maxThumbnailByteSize?: number;
  showFaceGuide?: boolean;
  faceGuideText?: string;
  soberTheme?: boolean;
  title?: string;
  noticeBanner?: string | null;
  onCancel: () => void;
  onApply: (result: CroppedImageResult) => void;
}

interface BoxRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

type HandleCorner = 'nw' | 'ne' | 'sw' | 'se';

type DragInteraction =
  | {
      kind: 'pan';
      startX: number;
      startY: number;
      startPanX: number;
      startPanY: number;
    }
  | {
      kind: 'resize';
      corner: HandleCorner;
      anchorX: number;
      anchorY: number;
    };

const DEFAULT_MIN_ZOOM = 1;
const DEFAULT_MAX_ZOOM = 4;
const STAGE_PADDING = 10;
const MIN_CROP_WIDTH = 84;

function clampValue(val: number, min: number, max: number): number {
  if (min > max) return min;
  return Math.min(Math.max(val, min), max);
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function formatAspectRatioLabel(width: number, height: number): string {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  const d = gcd(w, h);
  const rw = w / d;
  const rh = h / d;
  if (rw <= 24 && rh <= 24) {
    return `${rw}:${rh}`;
  }
  return `${(w / h).toFixed(2)}:1`;
}

export function computeCropBoxForStage(
  stageW: number,
  stageH: number,
  aspect: number
): BoxRect {
  const maxW = Math.max(MIN_CROP_WIDTH, stageW * 0.84);
  const maxH = Math.max(MIN_CROP_WIDTH / aspect, stageH * 0.8);
  let width = maxW;
  let height = width / aspect;
  if (height > maxH) {
    height = maxH;
    width = height * aspect;
  }
  return {
    x: (stageW - width) / 2,
    y: (stageH - height) / 2,
    width,
    height,
  };
}

/**
 * Computes source crop rectangle in natural image pixels locked strictly to target aspect ratio
 * so canvas rendering preserves proportions without stretching or distortion.
 */
export function computeProportionalSourceRect(
  naturalWidth: number,
  naturalHeight: number,
  targetAspect: number,
  cropWidthPx: number,
  cropLeftPx: number,
  cropTopPx: number,
  imgLeftPx: number,
  imgTopPx: number,
  imgScale: number
): { sx: number; sy: number; sw: number; sh: number } {
  const safeScale = Math.max(0.0001, imgScale);
  let sw = cropWidthPx / safeScale;
  let sh = sw / targetAspect;
  let sx = (cropLeftPx - imgLeftPx) / safeScale;
  let sy = (cropTopPx - imgTopPx) / safeScale;

  if (sw > naturalWidth) {
    sw = naturalWidth;
    sh = sw / targetAspect;
  }
  if (sh > naturalHeight) {
    sh = naturalHeight;
    sw = sh * targetAspect;
  }
  sx = clampValue(sx, 0, Math.max(0, naturalWidth - sw));
  sy = clampValue(sy, 0, Math.max(0, naturalHeight - sh));

  return { sx, sy, sw, sh };
}

function buildProcessedFilename(
  originalName: string,
  mimeType: SupportedOutputImageFormat,
  w: number,
  h: number
): string {
  const base = originalName.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]+/g, '-') || 'image';
  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  return `${base}-${w}x${h}.${ext}`;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: SupportedOutputImageFormat,
  quality: number
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Failed to generate processed image blob.'));
          return;
        }
        resolve(blob);
      },
      mimeType,
      mimeType === 'image/png' ? undefined : quality
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed to encode processed image blob.'));
      }
    };
    reader.onerror = () => reject(new Error('Failed to read processed image blob.'));
    reader.readAsDataURL(blob);
  });
}

export function ImageCropperModal({
  imageSrc,
  fileName,
  targetWidth = 1280,
  targetHeight = 720,
  aspectRatio,
  aspectPresets,
  cropShape = 'rect',
  outputFormat = 'image/webp',
  compressionQuality = 0.88,
  minZoom = DEFAULT_MIN_ZOOM,
  maxZoom = DEFAULT_MAX_ZOOM,
  allowCropResize = true,
  maxDataUrlLength = BLUEPRINT_LIMITS.eventPosterMax,
  maxByteSize,
  thumbnailWidth = 300,
  maxThumbnailByteSize = 55 * 1024,
  showFaceGuide = false,
  faceGuideText = 'Chehra frame ke beech mein rakhein',
  soberTheme = false,
  title,
  noticeBanner = null,
  onCancel,
  onApply,
}: ImageCropperModalProps) {
  const resolvedBaseHeight =
    aspectRatio && aspectRatio > 0 ? Math.max(1, Math.round(targetWidth / aspectRatio)) : targetHeight;

  const normalizedPresets = useMemo<CropAspectOption[]>(() => {
    if (aspectPresets && aspectPresets.length > 0) {
      return aspectPresets;
    }
    return [
      {
        id: 'default',
        label: formatAspectRatioLabel(targetWidth, resolvedBaseHeight),
        width: targetWidth,
        height: resolvedBaseHeight,
      },
    ];
  }, [aspectPresets, targetWidth, resolvedBaseHeight]);

  const [selectedPresetId, setSelectedPresetId] = useState<string>(normalizedPresets[0].id);

  useEffect(() => {
    setSelectedPresetId(normalizedPresets[0].id);
  }, [normalizedPresets]);

  const activePreset =
    normalizedPresets.find((p) => p.id === selectedPresetId) || normalizedPresets[0];
  const activeTargetW = activePreset.width;
  const activeTargetH = activePreset.height;
  const aspect = activeTargetW / activeTargetH;
  const aspectLabel = activePreset.label || formatAspectRatioLabel(activeTargetW, activeTargetH);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgElementRef = useRef<HTMLImageElement | null>(null);

  const [imageReady, setImageReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ width: number; height: number } | null>(null);
  const [stageSize, setStageSize] = useState<{ width: number; height: number }>({
    width: 480,
    height: 300,
  });

  const [zoom, setZoom] = useState(minZoom);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [cropBox, setCropBox] = useState<BoxRect>(() => computeCropBoxForStage(480, 300, aspect));
  const [applying, setApplying] = useState(false);
  const [applyProgress, setApplyProgress] = useState<number>(0);
  const [applyStageLabel, setApplyStageLabel] = useState<string>('');
  const [applyError, setApplyError] = useState<string | null>(null);

  const dragRef = useRef<DragInteraction | null>(null);
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{
    distance: number;
    zoom: number;
  } | null>(null);

  // Measure interactive stage responsively on desktop & mobile viewports
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageSize((prev) =>
          Math.abs(prev.width - rect.width) < 1 && Math.abs(prev.height - rect.height) < 1
            ? prev
            : { width: rect.width, height: rect.height }
        );
      }
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Load source image safely
  useEffect(() => {
    let active = true;
    setImageReady(false);
    setLoadError(null);
    setApplyError(null);

    const img = new Image();
    if (/^https?:\/\//i.test(imageSrc)) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (!active) return;
      if (img.naturalWidth < 1 || img.naturalHeight < 1) {
        setLoadError('Selected image has invalid dimensions. Please choose another PNG, JPG, or WebP file.');
        return;
      }
      imgElementRef.current = img;
      setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
      setImageReady(true);
    };
    img.onerror = () => {
      if (!active) return;
      setLoadError('Unable to load the selected image. Please choose another PNG, JPG, or WebP file.');
    };
    img.src = imageSrc;

    return () => {
      active = false;
    };
  }, [imageSrc]);

  const defaultBox = computeCropBoxForStage(stageSize.width, stageSize.height, aspect);
  const baseCoverScale = naturalSize
    ? Math.max(defaultBox.width / naturalSize.width, defaultBox.height / naturalSize.height)
    : 1;

  // Reset crop whenever stage size, aspect ratio, or image changes
  const handleResetCrop = useCallback(() => {
    const freshBox = computeCropBoxForStage(stageSize.width, stageSize.height, aspect);
    setZoom(minZoom);
    setPan({ x: 0, y: 0 });
    setCropBox(freshBox);
    setApplyError(null);
  }, [stageSize.width, stageSize.height, aspect, minZoom]);

  useEffect(() => {
    if (imageReady && stageSize.width > 0 && stageSize.height > 0) {
      handleResetCrop();
    }
  }, [imageReady, stageSize.width, stageSize.height, handleResetCrop]);

  const computeImageRect = useCallback(
    (z: number, p: { x: number; y: number }) => {
      if (!naturalSize) {
        return { left: 0, top: 0, width: stageSize.width, height: stageSize.height, scale: 1 };
      }
      const scale = baseCoverScale * z;
      const width = naturalSize.width * scale;
      const height = naturalSize.height * scale;
      const left = (stageSize.width - width) / 2 + p.x;
      const top = (stageSize.height - height) / 2 + p.y;
      return { left, top, width, height, scale };
    },
    [naturalSize, baseCoverScale, stageSize.width, stageSize.height]
  );

  const clampPanForBox = useCallback(
    (nextPan: { x: number; y: number }, z: number, box: BoxRect) => {
      if (!naturalSize) return nextPan;
      const scale = baseCoverScale * z;
      const dispW = naturalSize.width * scale;
      const dispH = naturalSize.height * scale;

      const rawLeft = (stageSize.width - dispW) / 2 + nextPan.x;
      const rawTop = (stageSize.height - dispH) / 2 + nextPan.y;

      const clampedLeft = clampValue(rawLeft, box.x + box.width - dispW, box.x);
      const clampedTop = clampValue(rawTop, box.y + box.height - dispH, box.y);

      return {
        x: clampedLeft + dispW / 2 - stageSize.width / 2,
        y: clampedTop + dispH / 2 - stageSize.height / 2,
      };
    },
    [naturalSize, baseCoverScale, stageSize.width, stageSize.height]
  );

  const applyZoomAtCropCenter = useCallback(
    (targetZoom: number) => {
      if (!naturalSize) return;
      const nextZoom = clampValue(targetZoom, minZoom, maxZoom);
      const oldScale = baseCoverScale * zoom;
      const newScale = baseCoverScale * nextZoom;
      const oldDispW = naturalSize.width * oldScale;
      const oldDispH = naturalSize.height * oldScale;
      const newDispW = naturalSize.width * newScale;
      const newDispH = naturalSize.height * newScale;

      let nextBox = { ...cropBox };
      const maxBoxW = Math.min(
        stageSize.width - STAGE_PADDING * 2,
        (stageSize.height - STAGE_PADDING * 2) * aspect,
        newDispW,
        newDispH * aspect
      );
      if (nextBox.width > maxBoxW) {
        const cx = nextBox.x + nextBox.width / 2;
        const cy = nextBox.y + nextBox.height / 2;
        const w = Math.max(MIN_CROP_WIDTH, maxBoxW);
        const h = w / aspect;
        nextBox = {
          x: clampValue(cx - w / 2, STAGE_PADDING, stageSize.width - STAGE_PADDING - w),
          y: clampValue(cy - h / 2, STAGE_PADDING, stageSize.height - STAGE_PADDING - h),
          width: w,
          height: h,
        };
        setCropBox(nextBox);
      }

      const cx = nextBox.x + nextBox.width / 2;
      const cy = nextBox.y + nextBox.height / 2;
      const oldLeft = (stageSize.width - oldDispW) / 2 + pan.x;
      const oldTop = (stageSize.height - oldDispH) / 2 + pan.y;

      const natCx = (cx - oldLeft) / oldScale;
      const natCy = (cy - oldTop) / oldScale;

      const newLeft = cx - natCx * newScale;
      const newTop = cy - natCy * newScale;

      const rawNextPan = {
        x: newLeft + newDispW / 2 - stageSize.width / 2,
        y: newTop + newDispH / 2 - stageSize.height / 2,
      };

      setZoom(nextZoom);
      setPan(clampPanForBox(rawNextPan, nextZoom, nextBox));
    },
    [
      naturalSize,
      minZoom,
      maxZoom,
      baseCoverScale,
      zoom,
      cropBox,
      stageSize.width,
      stageSize.height,
      aspect,
      pan.x,
      pan.y,
      clampPanForBox,
    ]
  );

  // Compute exact source crop in natural image coordinates
  const getSourceCropRect = useCallback(() => {
    if (!naturalSize) return { sx: 0, sy: 0, sw: 1, sh: 1 };
    const imgRect = computeImageRect(zoom, pan);
    return computeProportionalSourceRect(
      naturalSize.width,
      naturalSize.height,
      aspect,
      cropBox.width,
      cropBox.x,
      cropBox.y,
      imgRect.left,
      imgRect.top,
      imgRect.scale
    );
  }, [naturalSize, computeImageRect, zoom, pan, cropBox, aspect]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!imageReady) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartRef.current = { distance: Math.max(1, dist), zoom };
      dragRef.current = null;
      return;
    }

    if (activePointersRef.current.size === 1) {
      dragRef.current = {
        kind: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        startPanX: pan.x,
        startPanY: pan.y,
      };
    }
  };

  const handleCornerPointerDown = (
    corner: HandleCorner,
    e: React.PointerEvent<HTMLButtonElement>
  ) => {
    if (!imageReady || !allowCropResize) return;
    e.stopPropagation();
    e.preventDefault();
    const stageEl = stageRef.current;
    if (stageEl) {
      stageEl.setPointerCapture(e.pointerId);
    }

    const anchorX =
      corner === 'nw' || corner === 'sw' ? cropBox.x + cropBox.width : cropBox.x;
    const anchorY =
      corner === 'nw' || corner === 'ne' ? cropBox.y + cropBox.height : cropBox.y;

    dragRef.current = {
      kind: 'resize',
      corner,
      anchorX,
      anchorY,
    };
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!imageReady) return;

    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (activePointersRef.current.size === 2 && pinchStartRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const nextZoom = pinchStartRef.current.zoom * (dist / pinchStartRef.current.distance);
      applyZoomAtCropCenter(nextZoom);
      return;
    }

    const drag = dragRef.current;
    if (!drag) return;

    if (drag.kind === 'pan') {
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      setPan(clampPanForBox({ x: drag.startPanX + dx, y: drag.startPanY + dy }, zoom, cropBox));
      return;
    }

    if (drag.kind === 'resize' && allowCropResize) {
      const stageEl = stageRef.current;
      if (!stageEl) return;
      const rect = stageEl.getBoundingClientRect();
      const pointerX = e.clientX - rect.left;
      const pointerY = e.clientY - rect.top;
      const imgRect = computeImageRect(zoom, pan);

      const boundLeft = Math.max(STAGE_PADDING, imgRect.left);
      const boundTop = Math.max(STAGE_PADDING, imgRect.top);
      const boundRight = Math.min(stageSize.width - STAGE_PADDING, imgRect.left + imgRect.width);
      const boundBottom = Math.min(stageSize.height - STAGE_PADDING, imgRect.top + imgRect.height);

      const { anchorX, anchorY, corner } = drag;

      const maxAvailW =
        corner === 'nw' || corner === 'sw' ? anchorX - boundLeft : boundRight - anchorX;
      const maxAvailH =
        corner === 'nw' || corner === 'ne' ? anchorY - boundTop : boundBottom - anchorY;
      const maxAllowedW = Math.max(MIN_CROP_WIDTH, Math.min(maxAvailW, maxAvailH * aspect));

      const rawDx =
        corner === 'nw' || corner === 'sw' ? anchorX - pointerX : pointerX - anchorX;
      const rawDy =
        corner === 'nw' || corner === 'ne' ? anchorY - pointerY : pointerY - anchorY;

      const desiredW = Math.max(rawDx, rawDy * aspect);
      const nextW = clampValue(desiredW, Math.min(MIN_CROP_WIDTH, maxAllowedW), maxAllowedW);
      const nextH = nextW / aspect;

      const nextX = corner === 'nw' || corner === 'sw' ? anchorX - nextW : anchorX;
      const nextY = corner === 'nw' || corner === 'ne' ? anchorY - nextH : anchorY;

      setCropBox({
        x: nextX,
        y: nextY,
        width: nextW,
        height: nextH,
      });
    }
  };

  const handleStagePointerEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      dragRef.current = null;
    }
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleWheelZoom = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!imageReady) return;
    e.preventDefault();
    const delta = -e.deltaY * 0.002;
    applyZoomAtCropCenter(zoom + delta);
  };

  const imgRect = computeImageRect(zoom, pan);
  const effectiveCropW = naturalSize ? Math.round(cropBox.width / imgRect.scale) : 0;
  const effectiveCropH = naturalSize ? Math.round(cropBox.height / imgRect.scale) : 0;
  const isSourceSmallerThanTarget =
    naturalSize !== null && (effectiveCropW < activeTargetW || effectiveCropH < activeTargetH);

  const handleApplyCrop = async () => {
    const img = imgElementRef.current;
    if (!img || !naturalSize) return;

    setApplying(true);
    setApplyError(null);
    setApplyProgress(20);
    setApplyStageLabel('Cropping image...');

    try {
      const { sx, sy, sw, sh } = getSourceCropRect();
      const outW = activeTargetW;
      const outH = activeTargetH;

      setApplyProgress(45);
      setApplyStageLabel(`Resizing canvas to ${outW} × ${outH} px...`);

      // Progressive multi-pass downscaling for crisp edges on oversized inputs without distortion
      let sourceCanvas: HTMLCanvasElement | HTMLImageElement = img;
      let curSx = sx;
      let curSy = sy;
      let curSw = sw;
      let curSh = sh;

      while (curSw > outW * 2.2 && curSh > outH * 2.2) {
        const stepW = Math.max(outW * 2, Math.round(curSw * 0.5));
        const stepH = Math.max(outH * 2, Math.round(curSh * 0.5));
        const stepCanvas = document.createElement('canvas');
        stepCanvas.width = stepW;
        stepCanvas.height = stepH;
        const stepCtx = stepCanvas.getContext('2d');
        if (!stepCtx) break;
        stepCtx.imageSmoothingEnabled = true;
        stepCtx.imageSmoothingQuality = 'high';
        stepCtx.drawImage(sourceCanvas, curSx, curSy, curSw, curSh, 0, 0, stepW, stepH);
        sourceCanvas = stepCanvas;
        curSx = 0;
        curSy = 0;
        curSw = stepW;
        curSh = stepH;
      }

      const finalCanvas = document.createElement('canvas');
      finalCanvas.width = outW;
      finalCanvas.height = outH;
      const finalCtx = finalCanvas.getContext('2d');
      if (!finalCtx) {
        throw new Error('Unable to initialize canvas image processor.');
      }

      if (outputFormat !== 'image/png') {
        finalCtx.fillStyle = '#ffffff';
        finalCtx.fillRect(0, 0, outW, outH);
      }
      finalCtx.imageSmoothingEnabled = true;
      finalCtx.imageSmoothingQuality = 'high';
      finalCtx.drawImage(sourceCanvas, curSx, curSy, curSw, curSh, 0, 0, outW, outH);

      setApplyProgress(75);
      setApplyStageLabel('Generating processed file via canvas.toBlob()...');

      const startQ = clampValue(compressionQuality, 0.25, 0.98);
      const effectiveMaxBytes =
        typeof maxByteSize === 'number' && maxByteSize > 0 ? maxByteSize : Infinity;
      const candidateQualities =
        outputFormat === 'image/png'
          ? [1]
          : Array.from(
              new Set([
                startQ,
                Math.min(startQ, 0.86),
                Math.min(startQ, 0.8),
                0.72,
                0.64,
                0.54,
                0.44,
                0.34,
                0.26,
                0.2,
                0.16,
              ])
            );

      let finalBlob: Blob | null = null;
      let finalDataUrl = '';
      let finalMime: SupportedOutputImageFormat = outputFormat;
      let actualOutW = outW;
      let actualOutH = outH;

      const fitsLimits = (blob: Blob, encoded: string) =>
        blob.size <= effectiveMaxBytes && encoded.length <= maxDataUrlLength;

      for (const q of candidateQualities) {
        const blob = await canvasToBlob(finalCanvas, outputFormat, q);
        const encoded = await blobToDataUrl(blob);
        finalBlob = blob;
        finalDataUrl = encoded;
        if (fitsLimits(blob, encoded)) {
          break;
        }
      }

      // If caller requested lossless PNG but output still exceeds storage/byte limit,
      // step cleanly to compressed WebP/JPEG via canvas.toBlob() so upload succeeds without distortion.
      if ((!finalBlob || !fitsLimits(finalBlob, finalDataUrl)) && outputFormat === 'image/png') {
        for (const fallbackMime of ['image/webp', 'image/jpeg'] as const) {
          for (const q of [0.9, 0.8, 0.7, 0.58, 0.45]) {
            const blob = await canvasToBlob(finalCanvas, fallbackMime, q);
            const encoded = await blobToDataUrl(blob);
            finalBlob = blob;
            finalDataUrl = encoded;
            finalMime = fallbackMime;
            if (fitsLimits(blob, encoded)) {
              break;
            }
          }
          if (finalBlob && fitsLimits(finalBlob, finalDataUrl)) break;
        }
      }

      // Proportional dimension step-down if image complexity still exceeds maxByteSize
      if (!finalBlob || !fitsLimits(finalBlob, finalDataUrl)) {
        for (const scaleFactor of [0.85, 0.72, 0.6]) {
          const scaledW = Math.max(320, Math.round((outW * scaleFactor) / 8) * 8);
          const scaledH = Math.max(180, Math.round(scaledW / aspect));
          const scaledCanvas = document.createElement('canvas');
          scaledCanvas.width = scaledW;
          scaledCanvas.height = scaledH;
          const scaledCtx = scaledCanvas.getContext('2d');
          if (!scaledCtx) continue;
          if (finalMime !== 'image/png') {
            scaledCtx.fillStyle = '#ffffff';
            scaledCtx.fillRect(0, 0, scaledW, scaledH);
          }
          scaledCtx.imageSmoothingEnabled = true;
          scaledCtx.imageSmoothingQuality = 'high';
          scaledCtx.drawImage(finalCanvas, 0, 0, outW, outH, 0, 0, scaledW, scaledH);

          for (const q of [0.82, 0.7, 0.56, 0.42, 0.3]) {
            const blob = await canvasToBlob(scaledCanvas, finalMime, q);
            const encoded = await blobToDataUrl(blob);
            finalBlob = blob;
            finalDataUrl = encoded;
            actualOutW = scaledW;
            actualOutH = scaledH;
            if (fitsLimits(blob, encoded)) {
              break;
            }
          }
          if (finalBlob && fitsLimits(finalBlob, finalDataUrl)) break;
        }
      }

      if (!finalBlob || !finalDataUrl || !fitsLimits(finalBlob, finalDataUrl)) {
        throw new Error(
          typeof maxByteSize === 'number' && maxByteSize > 0
            ? `Processed image exceeds ${Math.round(maxByteSize / 1024)} KB limit. Please zoom in slightly or pick a lighter image.`
            : 'Processed image exceeds storage size limit. Please zoom in slightly or pick a lighter image.'
        );
      }

      setApplyProgress(88);
      setApplyStageLabel('Creating 300px WebP thumbnail...');

      const thumbW = Math.max(120, Math.round(thumbnailWidth));
      const thumbH = Math.max(90, Math.round(thumbW / aspect));
      const thumbCanvas = document.createElement('canvas');
      thumbCanvas.width = thumbW;
      thumbCanvas.height = thumbH;
      const thumbCtx = thumbCanvas.getContext('2d');
      let thumbDataUrl = finalDataUrl;
      let thumbByteSize = finalBlob.size;

      if (thumbCtx) {
        thumbCtx.fillStyle = '#ffffff';
        thumbCtx.fillRect(0, 0, thumbW, thumbH);
        thumbCtx.imageSmoothingEnabled = true;
        thumbCtx.imageSmoothingQuality = 'high';
        thumbCtx.drawImage(finalCanvas, 0, 0, outW, outH, 0, 0, thumbW, thumbH);

        for (const tq of [0.8, 0.7, 0.58, 0.45]) {
          const tBlob = await canvasToBlob(thumbCanvas, 'image/webp', tq);
          const tDataUrl = await blobToDataUrl(tBlob);
          thumbDataUrl = tDataUrl;
          thumbByteSize = tBlob.size;
          if (tBlob.size <= maxThumbnailByteSize && tDataUrl.length <= 85000) {
            break;
          }
        }
      }

      const processedFile = new File(
        [finalBlob],
        buildProcessedFilename(fileName, finalMime, actualOutW, actualOutH),
        { type: finalMime, lastModified: Date.now() }
      );

      setApplyProgress(95);
      setApplyStageLabel('Validating processed dimensions...');

      const verified = await new Promise<{ width: number; height: number }>((resolve, reject) => {
        const checkImg = new Image();
        checkImg.onload = () => {
          resolve({ width: checkImg.naturalWidth, height: checkImg.naturalHeight });
        };
        checkImg.onerror = () => {
          reject(new Error('Failed to validate processed image output.'));
        };
        checkImg.src = finalDataUrl;
      });

      if (verified.width !== actualOutW || verified.height !== actualOutH) {
        throw new Error(
          `Expected ${actualOutW} × ${actualOutH} px output, got ${verified.width} × ${verified.height} px.`
        );
      }

      const imageType: CroppedImageOrientationType =
        verified.width >= verified.height ? 'landscape' : 'portrait';

      setApplyProgress(100);
      setApplyStageLabel('Complete');
      onApply({
        dataUrl: finalDataUrl,
        thumbnailDataUrl: thumbDataUrl,
        thumbnailWidth: thumbW,
        thumbnailHeight: thumbH,
        thumbnailByteSize: thumbByteSize,
        imageType,
        blob: finalBlob,
        file: processedFile,
        width: verified.width,
        height: verified.height,
        mimeType: finalMime,
        byteSize: finalBlob.size,
      });
    } catch (err) {
      setApplyError(err instanceof Error ? err.message : 'Unable to process cropped image.');
      setApplyProgress(0);
      setApplyStageLabel('');
    } finally {
      setApplying(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-[#043D2E]/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
      onClick={onCancel}
    >
      <div
        className={`bg-[#FFFDF8] w-full sm:max-w-3xl max-h-[94vh] sm:rounded-3xl rounded-t-3xl overflow-y-auto shadow-2xl border flex flex-col ${
          soberTheme ? 'border-slate-300' : 'border-[#BD984B]/45'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className={`sticky top-0 z-10 bg-[#FFFDF8] border-b px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 ${
            soberTheme ? 'border-slate-200' : 'border-[#BD984B]/30'
          }`}
        >
          <div className="min-w-0">
            <h3 className="text-base sm:text-lg font-semibold text-[#075B45] truncate">
              {title || `Crop & Resize Image (${aspectLabel})`}
            </h3>
            <p className="text-xs text-[#4E5B61] truncate tabular-nums">
              {fileName}
              {naturalSize ? ` · Original: ${naturalSize.width} × ${naturalSize.height} px` : ''}
              {` · Output: ${activeTargetW} × ${activeTargetH} px (WebP)`}
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={applying}
            aria-label="Cancel crop"
            className="w-11 h-11 rounded-full hover:bg-slate-100 flex items-center justify-center shrink-0 cursor-pointer disabled:opacity-40"
          >
            <X className="w-5 h-5 text-[#263238]" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-4">
          {noticeBanner && (
            <div
              role="status"
              className="flex items-start gap-2.5 text-xs sm:text-sm font-medium text-amber-900 bg-amber-50 border border-amber-300 rounded-xl px-3.5 py-2.5"
            >
              <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>{noticeBanner}</span>
            </div>
          )}

          {normalizedPresets.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-[#4E5B61]">Aspect Ratio:</span>
              {normalizedPresets.map((preset) => {
                const active = preset.id === activePreset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setSelectedPresetId(preset.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45]'
                        : 'bg-[#FAF7F0] text-[#263238] border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label} ({preset.width}×{preset.height})
                  </button>
                );
              })}
            </div>
          )}

          {loadError ? (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-800 text-sm">
              {loadError}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Interactive Cropping Stage */}
              <div className="lg:col-span-12 space-y-3">
                <div
                  ref={stageRef}
                  onPointerDown={handleStagePointerDown}
                  onPointerMove={handleStagePointerMove}
                  onPointerUp={handleStagePointerEnd}
                  onPointerCancel={handleStagePointerEnd}
                  onWheel={handleWheelZoom}
                  className={`relative w-full h-[290px] sm:h-[360px] rounded-2xl bg-[#101815] overflow-hidden touch-none select-none cursor-grab active:cursor-grabbing border ${
                    soberTheme ? 'border-slate-300' : 'border-[#BD984B]/45'
                  }`}
                >
                  {imageReady && (
                    <>
                      <img
                        src={imageSrc}
                        alt="Crop workspace"
                        draggable={false}
                        style={{
                          width: `${imgRect.width}px`,
                          height: `${imgRect.height}px`,
                          transform: `translate3d(${imgRect.left}px, ${imgRect.top}px, 0)`,
                        }}
                        className="absolute top-0 left-0 max-w-none pointer-events-none select-none will-change-transform"
                      />

                      {/* Dimmed exterior + crisp cropping window */}
                      <div
                        style={{
                          left: `${cropBox.x}px`,
                          top: `${cropBox.y}px`,
                          width: `${cropBox.width}px`,
                          height: `${cropBox.height}px`,
                          boxShadow: '0 0 0 9999px rgba(10, 22, 18, 0.7)',
                        }}
                        className="absolute border-2 border-[#FAF7F0] pointer-events-none"
                      >
                        {cropShape === 'round' && (
                          <div className="absolute inset-0 rounded-full border-2 border-dashed border-white/85 pointer-events-none" />
                        )}

                        {/* Portrait Passport Face Oval Guide */}
                        {showFaceGuide && cropShape !== 'round' && (
                          <div
                            aria-hidden="true"
                            className="absolute inset-0 flex items-center justify-center pointer-events-none"
                          >
                            <div className="w-[64%] h-[62%] -translate-y-[4%] rounded-[50%] border-2 border-dashed border-white/95 shadow-[0_0_0_1px_rgba(7,91,69,0.75)]" />
                          </div>
                        )}

                        <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none">
                          <div className="border-r border-b border-white/25" />
                          <div className="border-r border-b border-white/25" />
                          <div className="border-b border-white/25" />
                          <div className="border-r border-b border-white/25" />
                          <div className="border-r border-b border-white/25" />
                          <div className="border-b border-white/25" />
                          <div className="border-r border-white/25" />
                          <div className="border-r border-white/25" />
                          <div />
                        </div>

                        {allowCropResize &&
                          (
                            [
                              {
                                corner: 'nw' as const,
                                posClass: '-top-4 -left-4 cursor-nwse-resize',
                                bracketClass: 'border-t-[3px] border-l-[3px] top-3 left-3',
                              },
                              {
                                corner: 'ne' as const,
                                posClass: '-top-4 -right-4 cursor-nesw-resize',
                                bracketClass: 'border-t-[3px] border-r-[3px] top-3 right-3',
                              },
                              {
                                corner: 'sw' as const,
                                posClass: '-bottom-4 -left-4 cursor-nesw-resize',
                                bracketClass: 'border-b-[3px] border-l-[3px] bottom-3 left-3',
                              },
                              {
                                corner: 'se' as const,
                                posClass: '-bottom-4 -right-4 cursor-nwse-resize',
                                bracketClass: 'border-b-[3px] border-r-[3px] bottom-3 right-3',
                              },
                            ] as const
                          ).map((h) => (
                            <button
                              key={h.corner}
                              type="button"
                              aria-label={`Resize ${h.corner} crop corner`}
                              onPointerDown={(e) => handleCornerPointerDown(h.corner, e)}
                              className={`absolute w-9 h-9 pointer-events-auto touch-none flex items-center justify-center ${h.posClass}`}
                            >
                              <span
                                className={`absolute w-4 h-4 drop-shadow ${
                                  soberTheme ? 'border-white' : 'border-[#BD984B]'
                                } ${h.bracketClass}`}
                              />
                            </button>
                          ))}
                      </div>

                      {showFaceGuide && (
                        <div className="absolute bottom-2.5 inset-x-3 flex justify-center pointer-events-none">
                          <span className="px-3 py-1 rounded-lg bg-[#043D2E]/90 text-[#FAF7F0] text-[11px] font-semibold tracking-wide shadow">
                            {faceGuideText}
                          </span>
                        </div>
                      )}
                    </>
                  )}

                  {!imageReady && (
                    <div className="absolute inset-0 flex items-center justify-center text-xs text-[#FAF7F0]/80">
                      Loading image...
                    </div>
                  )}
                </div>

                {/* Zoom & Reset Controls */}
                <div
                  className={`flex flex-wrap items-center gap-3 p-3 rounded-2xl bg-[#FAF7F0] border ${
                    soberTheme ? 'border-slate-200' : 'border-[#BD984B]/35'
                  }`}
                >
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => applyZoomAtCropCenter(zoom - 0.2)}
                      disabled={!imageReady || zoom <= minZoom}
                      aria-label="Zoom out"
                      className="w-11 h-11 rounded-xl border border-slate-300 bg-[#FFFDF8] text-[#263238] hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                    >
                      <ZoomOut className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => applyZoomAtCropCenter(zoom + 0.2)}
                      disabled={!imageReady || zoom >= maxZoom}
                      aria-label="Zoom in"
                      className="w-11 h-11 rounded-xl border border-slate-300 bg-[#FFFDF8] text-[#263238] hover:bg-slate-100 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                    >
                      <ZoomIn className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex-1 min-w-[140px] flex items-center gap-2.5">
                    <input
                      type="range"
                      min={minZoom}
                      max={maxZoom}
                      step={0.02}
                      value={zoom}
                      disabled={!imageReady}
                      onChange={(e) => applyZoomAtCropCenter(Number(e.target.value))}
                      aria-label="Zoom level"
                      className="w-full accent-[#075B45] cursor-pointer"
                    />
                    <span className="text-xs font-semibold text-[#263238] tabular-nums w-10 text-right shrink-0">
                      {zoom.toFixed(1)}×
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={handleResetCrop}
                    disabled={!imageReady || applying}
                    className="min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 bg-[#FFFDF8] text-xs font-medium text-[#263238] hover:bg-slate-100 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-[#075B45]" />
                    <span>Reset Crop</span>
                  </button>
                </div>

                <p className="text-xs text-[#4E5B61] flex items-center gap-1.5">
                  <Move className="w-3.5 h-3.5 text-[#075B45] shrink-0" />
                  <span>
                    {showFaceGuide
                      ? `${faceGuideText} · Drag to move, zoom to adjust (3:4 portrait locked)`
                      : `Drag image to reposition · Use slider, wheel or pinch to zoom (${aspectLabel} locked)`}
                  </span>
                </p>

                {isSourceSmallerThanTarget && imageReady && (
                  <div className="flex items-start gap-2 text-[11px] text-[#755718] bg-[#FCF6E8] border border-[#BD984B]/50 rounded-xl px-3 py-2 leading-relaxed">
                    <Info className="w-3.5 h-3.5 text-[#BD984B] shrink-0 mt-0.5" />
                    <span>
                      Selected area ({effectiveCropW} × {effectiveCropH} px) is smaller than {activeTargetW} × {activeTargetH} px. It will be scaled proportionally to {activeTargetW} × {activeTargetH} px without stretching.
                    </span>
                  </div>
                )}

                {applying && (
                  <div className="space-y-1.5 p-3 rounded-xl bg-[#075B45]/5 border border-[#075B45]/25">
                    <div className="flex items-center justify-between text-xs font-semibold text-[#075B45]">
                      <span>{applyStageLabel || 'Processing...'}</span>
                      <span className="tabular-nums">{applyProgress}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#F2ECE0] overflow-hidden">
                      <div
                        className="h-full bg-[#075B45] transition-all duration-150"
                        style={{ width: `${applyProgress}%` }}
                      />
                    </div>
                  </div>
                )}

                {applyError && (
                  <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                    {applyError}
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div
          className={`sticky bottom-0 z-10 bg-[#FFFDF8] border-t px-4 sm:px-6 py-3.5 flex items-center justify-end gap-3 ${
            soberTheme ? 'border-slate-200' : 'border-[#BD984B]/30'
          }`}
        >
          <button
            type="button"
            onClick={onCancel}
            disabled={applying}
            className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 bg-[#FAF7F0] text-sm font-medium text-[#263238] hover:bg-slate-100 cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApplyCrop}
            disabled={!imageReady || applying || Boolean(loadError)}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#075B45] text-[#FAF7F0] text-sm font-semibold hover:bg-[#054635] disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>{applying ? 'Processing...' : 'Apply Crop'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

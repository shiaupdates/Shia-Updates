import { useEffect, useId, useRef, useState } from 'react';
import { CheckCircle2, Crop, ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
import { BLUEPRINT_LIMITS } from '../types';
import { normalizeImageExifOrientation } from '../utils/exifOrientation';
import {
  formatAspectRatioLabel,
  ImageCropperModal,
  type CropAspectOption,
  type CroppedImageOrientationType,
  type CroppedImageResult,
  type SupportedOutputImageFormat,
} from './ImageCropperModal';

/**
 * ============================================================================
 * UniversalImageUploader — Application-Wide Centralized Image System
 * ============================================================================
 *
 * Development Standard for All Existing & Future Sections:
 * Every image upload field in the application MUST use <UniversalImageUploader />
 * with its own section-specific dimensions, aspect ratio, format, and limits.
 *
 * Do NOT reuse one global dimension across unrelated sections, and do NOT
 * reject source images simply because their original dimensions differ from the
 * destination canvas.
 *
 * Example (Section with explicit dimensions):
 * ```tsx
 * <UniversalImageUploader
 *   preset="businessAdBanner"
 *   targetWidth={1200}
 *   targetHeight={675}
 *   aspectRatio={16 / 9}
 *   maxFileSizeMb={25}
 *   acceptedFormats={['image/png', 'image/jpeg', 'image/webp']}
 *   outputFormat="image/jpeg"
 *   compressionQuality={0.9}
 *   label="Creative Banner"
 *   value={imageUrl}
 *   onChange={(processedDataUrl, meta) => {
 *     // meta.file is a real processed File created via canvas.toBlob()
 *     // meta.width & meta.height match the exact destination dimensions
 *     setImageUrl(processedDataUrl);
 *   }}
 *   onRemove={() => setImageUrl('')}
 * />
 * ```
 *
 * Future sections (e.g., Business Logos / Business Profiles):
 * ```tsx
 * <UniversalImageUploader
 *   preset="businessLogo"
 *   targetWidth={512}
 *   targetHeight={512}
 *   aspectRatio={1}
 *   label="Business Logo"
 *   value={logoUrl}
 *   onChange={(url) => setLogoUrl(url)}
 *   onRemove={() => setLogoUrl('')}
 * />
 * ```
 */

export type ImageUploadPresetKey =
  | 'eventBanner'
  | 'businessAdBanner'
  | 'adminBanner'
  | 'homeBannerMobile'
  | 'homeBannerDesktop'
  | 'inteqalPortrait'
  | 'userAvatar'
  | 'businessLogo'
  | 'businessProfile';

export interface ImageUploadPresetConfig {
  targetWidth: number;
  targetHeight: number;
  aspectRatio: number;
  maxDataUrlLength: number;
  maxByteSize?: number;
  maxFileSizeMb: number;
  minSourceWidth?: number;
  thumbnailWidth?: number;
  showFaceGuide?: boolean;
  soberTheme?: boolean;
  imageType: CroppedImageOrientationType;
  outputFormat: SupportedOutputImageFormat;
  compressionQuality: number;
  cropShape: 'rect' | 'round';
  previewVariant: 'banner' | 'portrait' | 'avatar';
  aspectLabel: string;
}

export const IMAGE_UPLOAD_PRESETS: Record<ImageUploadPresetKey, ImageUploadPresetConfig> = {
  eventBanner: {
    targetWidth: 1280,
    targetHeight: 720,
    aspectRatio: 16 / 9,
    maxDataUrlLength: BLUEPRINT_LIMITS.eventPosterMax,
    maxByteSize: 200 * 1024,
    maxFileSizeMb: 25,
    minSourceWidth: 640,
    thumbnailWidth: 300,
    showFaceGuide: false,
    soberTheme: false,
    imageType: 'landscape',
    outputFormat: 'image/webp',
    compressionQuality: 0.88,
    cropShape: 'rect',
    previewVariant: 'banner',
    aspectLabel: '16:9',
  },
  businessAdBanner: {
    targetWidth: 1080,
    targetHeight: 1080,
    aspectRatio: 1,
    maxDataUrlLength: BLUEPRINT_LIMITS.bannerImageMax,
    maxByteSize: 148 * 1024,
    maxFileSizeMb: 25,
    minSourceWidth: 400,
    thumbnailWidth: 300,
    showFaceGuide: false,
    soberTheme: false,
    imageType: 'landscape',
    outputFormat: 'image/webp',
    compressionQuality: 0.86,
    cropShape: 'rect',
    previewVariant: 'portrait',
    aspectLabel: '1:1',
  },
  adminBanner: {
    targetWidth: 1280,
    targetHeight: 720,
    aspectRatio: 16 / 9,
    maxDataUrlLength: BLUEPRINT_LIMITS.bannerImageMax,
    maxByteSize: 200 * 1024,
    maxFileSizeMb: 25,
    minSourceWidth: 640,
    thumbnailWidth: 300,
    showFaceGuide: false,
    soberTheme: false,
    imageType: 'landscape',
    outputFormat: 'image/webp',
    compressionQuality: 0.88,
    cropShape: 'rect',
    previewVariant: 'banner',
    aspectLabel: '16:9',
  },
  homeBannerMobile: {
    targetWidth: 1080,
    targetHeight: 1080,
    aspectRatio: 1,
    maxDataUrlLength: BLUEPRINT_LIMITS.bannerImageMax,
    maxByteSize: 148 * 1024,
    maxFileSizeMb: 25,
    minSourceWidth: 400,
    thumbnailWidth: 300,
    showFaceGuide: false,
    soberTheme: false,
    imageType: 'landscape',
    outputFormat: 'image/webp',
    compressionQuality: 0.86,
    cropShape: 'rect',
    previewVariant: 'portrait',
    aspectLabel: '1:1',
  },
  homeBannerDesktop: {
    targetWidth: 1200,
    targetHeight: 600,
    aspectRatio: 2,
    maxDataUrlLength: BLUEPRINT_LIMITS.bannerImageMax,
    maxByteSize: 148 * 1024,
    maxFileSizeMb: 25,
    minSourceWidth: 600,
    thumbnailWidth: 300,
    showFaceGuide: false,
    soberTheme: false,
    imageType: 'landscape',
    outputFormat: 'image/webp',
    compressionQuality: 0.86,
    cropShape: 'rect',
    previewVariant: 'banner',
    aspectLabel: '2:1',
  },
  inteqalPortrait: {
    targetWidth: 600,
    targetHeight: 800,
    aspectRatio: 3 / 4,
    maxDataUrlLength: BLUEPRINT_LIMITS.inteqalPhotoMax,
    maxByteSize: 150 * 1024,
    maxFileSizeMb: 25,
    minSourceWidth: 300,
    thumbnailWidth: 300,
    showFaceGuide: true,
    soberTheme: true,
    imageType: 'portrait',
    outputFormat: 'image/webp',
    compressionQuality: 0.88,
    cropShape: 'rect',
    previewVariant: 'portrait',
    aspectLabel: '3:4',
  },
  userAvatar: {
    targetWidth: 400,
    targetHeight: 400,
    aspectRatio: 1,
    maxDataUrlLength: BLUEPRINT_LIMITS.userAvatarMax,
    maxByteSize: 100 * 1024,
    maxFileSizeMb: 15,
    minSourceWidth: 160,
    thumbnailWidth: 180,
    showFaceGuide: false,
    soberTheme: false,
    imageType: 'portrait',
    outputFormat: 'image/webp',
    compressionQuality: 0.86,
    cropShape: 'round',
    previewVariant: 'avatar',
    aspectLabel: '1:1',
  },
  businessLogo: {
    targetWidth: 512,
    targetHeight: 512,
    aspectRatio: 1,
    maxDataUrlLength: 180000,
    maxByteSize: 140 * 1024,
    maxFileSizeMb: 15,
    minSourceWidth: 200,
    thumbnailWidth: 256,
    showFaceGuide: false,
    soberTheme: false,
    imageType: 'landscape',
    outputFormat: 'image/webp',
    compressionQuality: 0.88,
    cropShape: 'rect',
    previewVariant: 'portrait',
    aspectLabel: '1:1',
  },
  businessProfile: {
    targetWidth: 800,
    targetHeight: 800,
    aspectRatio: 1,
    maxDataUrlLength: 240000,
    maxByteSize: 180 * 1024,
    maxFileSizeMb: 20,
    minSourceWidth: 240,
    thumbnailWidth: 300,
    showFaceGuide: false,
    soberTheme: false,
    imageType: 'landscape',
    outputFormat: 'image/webp',
    compressionQuality: 0.88,
    cropShape: 'rect',
    previewVariant: 'portrait',
    aspectLabel: '1:1',
  },
};

export interface UploadedImageMeta {
  width: number;
  height: number;
  fileName: string;
  byteSize: number;
  thumbnailDataUrl?: string;
  thumbnailWidth?: number;
  thumbnailHeight?: number;
  thumbnailByteSize?: number;
  imageType?: CroppedImageOrientationType;
  mimeType?: SupportedOutputImageFormat;
  file?: File;
  blob?: Blob;
}

export interface UniversalImageQuickPreset {
  label: string;
  url: string;
}

export interface UniversalImageUploaderProps {
  value: string;
  onChange: (dataUrl: string, meta?: UploadedImageMeta) => void;
  onRemove?: () => void;
  preset?: ImageUploadPresetKey;
  targetWidth?: number;
  targetHeight?: number;
  aspectRatio?: number;
  aspectPresets?: CropAspectOption[];
  cropShape?: 'rect' | 'round';
  previewVariant?: 'banner' | 'portrait' | 'avatar';
  acceptedFormats?: Array<'image/png' | 'image/jpeg' | 'image/webp'>;
  outputFormat?: SupportedOutputImageFormat;
  compressionQuality?: number;
  minZoom?: number;
  maxZoom?: number;
  allowCropResize?: boolean;
  maxDataUrlLength?: number;
  maxByteSize?: number;
  minSourceWidth?: number;
  showFaceGuide?: boolean;
  faceGuideText?: string;
  soberTheme?: boolean;
  maxFileSizeMb?: number;
  maxSourceFileMb?: number;
  label: string;
  required?: boolean;
  ctaLabel?: string;
  changeLabel?: string;
  hint?: string;
  fileName?: string;
  externalError?: string | null;
  disabled?: boolean;
  quickPresets?: UniversalImageQuickPreset[];
  deferCrop?: boolean;
  onRawSelected?: (src: string, fileName: string, isObjectUrl?: boolean) => void;
  externalCropRequest?: { requestId: number; src: string; fileName: string; notice?: string } | null;
  cropNoticeBanner?: string | null;
  onCropCancel?: () => void;
}

const DEFAULT_SUPPORTED_FORMATS: Array<'image/png' | 'image/jpeg' | 'image/webp'> = [
  'image/png',
  'image/jpeg',
  'image/webp',
];

function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const base64 = dataUrl.slice(commaIdx + 1);
  return Math.round((base64.length * 3) / 4);
}

export function resolveDestinationCanvasDimensions(options: {
  preset?: ImageUploadPresetKey;
  targetWidth?: number;
  targetHeight?: number;
  aspectRatio?: number;
}): { width: number; height: number; aspectRatio: number; aspectLabel: string } {
  const presetCfg = IMAGE_UPLOAD_PRESETS[options.preset ?? 'eventBanner'];
  const explicitW = options.targetWidth;
  const explicitH = options.targetHeight;
  const explicitAspect = options.aspectRatio;

  let width = explicitW ?? presetCfg.targetWidth;
  let height = explicitH ?? presetCfg.targetHeight;

  if (explicitW !== undefined && explicitH === undefined && explicitAspect && explicitAspect > 0) {
    height = Math.max(1, Math.round(explicitW / explicitAspect));
  } else if (
    explicitH !== undefined &&
    explicitW === undefined &&
    explicitAspect &&
    explicitAspect > 0
  ) {
    width = Math.max(1, Math.round(explicitH * explicitAspect));
  } else if (
    explicitW === undefined &&
    explicitH === undefined &&
    explicitAspect &&
    explicitAspect > 0
  ) {
    height = Math.max(1, Math.round(width / explicitAspect));
  }

  const resolvedRatio = explicitAspect && explicitAspect > 0 ? explicitAspect : width / height;
  return {
    width,
    height,
    aspectRatio: resolvedRatio,
    aspectLabel: formatAspectRatioLabel(width, height),
  };
}

export function UniversalImageUploader({
  value,
  onChange,
  onRemove,
  preset = 'eventBanner',
  targetWidth,
  targetHeight,
  aspectRatio,
  aspectPresets,
  cropShape,
  previewVariant,
  acceptedFormats = DEFAULT_SUPPORTED_FORMATS,
  outputFormat,
  compressionQuality,
  minZoom = 1,
  maxZoom = 4,
  allowCropResize = true,
  maxDataUrlLength,
  maxByteSize,
  minSourceWidth,
  showFaceGuide,
  faceGuideText,
  soberTheme,
  maxFileSizeMb,
  maxSourceFileMb,
  label,
  required = false,
  ctaLabel = 'Upload Image',
  changeLabel = 'Change',
  hint,
  fileName: controlledFileName,
  externalError,
  disabled = false,
  quickPresets,
  deferCrop = false,
  onRawSelected,
  externalCropRequest,
  cropNoticeBanner = null,
  onCropCancel,
}: UniversalImageUploaderProps) {
  const presetConfig = IMAGE_UPLOAD_PRESETS[preset];
  const dims = resolveDestinationCanvasDimensions({
    preset,
    targetWidth,
    targetHeight,
    aspectRatio,
  });

  const resolvedWidth = dims.width;
  const resolvedHeight = dims.height;
  const resolvedAspect = dims.aspectRatio;
  const aspectLabel = dims.aspectLabel;

  const resolvedShape = cropShape ?? presetConfig.cropShape;
  const resolvedVariant = previewVariant ?? presetConfig.previewVariant;
  const resolvedMaxBytes = maxDataUrlLength ?? presetConfig.maxDataUrlLength;
  const resolvedMaxByteSize = maxByteSize ?? presetConfig.maxByteSize;
  const resolvedMinSourceWidth = minSourceWidth ?? presetConfig.minSourceWidth ?? 0;
  const resolvedShowFaceGuide = showFaceGuide ?? presetConfig.showFaceGuide ?? false;
  const resolvedSoberTheme = soberTheme ?? presetConfig.soberTheme ?? false;
  const resolvedThumbWidth = presetConfig.thumbnailWidth ?? 300;
  const resolvedMaxFileMb = maxFileSizeMb ?? maxSourceFileMb ?? presetConfig.maxFileSizeMb;
  const resolvedOutputFormat = outputFormat ?? presetConfig.outputFormat;
  const resolvedQuality = compressionQuality ?? presetConfig.compressionQuality;

  const inputId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const activeObjectUrlsRef = useRef<Set<string>>(new Set());

  const [internalFileName, setInternalFileName] = useState('');
  const [thumbnailPreviewUrl, setThumbnailPreviewUrl] = useState<string | null>(null);
  const [imageDims, setImageDims] = useState<{ width: number; height: number } | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [loadingFile, setLoadingFile] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const [cropSource, setCropSource] = useState<{ src: string; fileName: string } | null>(null);
  const [pendingCrop, setPendingCrop] = useState<{
    src: string;
    fileName: string;
    notice?: string;
  } | null>(null);
  const handledExternalCropIdRef = useRef<number>(0);

  useEffect(() => {
    const urls = activeObjectUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  useEffect(() => {
    if (!externalCropRequest || !externalCropRequest.requestId) return;
    if (handledExternalCropIdRef.current === externalCropRequest.requestId) return;
    handledExternalCropIdRef.current = externalCropRequest.requestId;
    setPendingCrop({
      src: externalCropRequest.src,
      fileName: externalCropRequest.fileName,
      notice: externalCropRequest.notice,
    });
  }, [externalCropRequest]);

  useEffect(() => {
    if (!value) {
      setImageDims(null);
      setStatusNotice(null);
      setInternalFileName('');
      setThumbnailPreviewUrl(null);
    }
  }, [value]);

  const revokeObjectUrlIfTracked = (url?: string | null) => {
    if (url && activeObjectUrlsRef.current.has(url)) {
      URL.revokeObjectURL(url);
      activeObjectUrlsRef.current.delete(url);
    }
  };

  const openFileInCropper = async (file: File) => {
    if (disabled) return;

    if (!acceptedFormats.includes(file.type as 'image/png' | 'image/jpeg' | 'image/webp')) {
      setLocalError('Unsupported format. Please select a PNG, JPG, or WebP image.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const maxBytes = resolvedMaxFileMb * 1024 * 1024;
    if (file.size > maxBytes) {
      setLocalError(
        `Image file is too large (${(file.size / (1024 * 1024)).toFixed(1)} MB). Maximum allowed file size is ${resolvedMaxFileMb} MB.`
      );
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    setLoadingFile(true);
    setLocalError(null);
    setStatusNotice(null);

    try {
      const normalized = await normalizeImageExifOrientation(file);
      if (normalized.objectUrlToRevoke && !onRawSelected) {
        activeObjectUrlsRef.current.add(normalized.objectUrlToRevoke);
      }

      if (resolvedMinSourceWidth > 0 && normalized.width < resolvedMinSourceWidth) {
        if (normalized.objectUrlToRevoke) {
          URL.revokeObjectURL(normalized.objectUrlToRevoke);
          activeObjectUrlsRef.current.delete(normalized.objectUrlToRevoke);
        }
        setLocalError('Saaf, badi photo upload karein');
        setLoadingFile(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
        return;
      }

      setLoadingFile(false);
      onRawSelected?.(normalized.src, file.name, Boolean(normalized.objectUrlToRevoke));
      if (!deferCrop) {
        setPendingCrop({ src: normalized.src, fileName: file.name });
      }
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch {
      setLocalError('Unable to read this image file. Please try another PNG, JPG, or WebP file.');
      setLoadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void openFileInCropper(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (disabled) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void openFileInCropper(file);
    }
  };

  const handleCancelCrop = () => {
    if (pendingCrop && pendingCrop.src !== cropSource?.src) {
      revokeObjectUrlIfTracked(pendingCrop.src);
    }
    setPendingCrop(null);
    onCropCancel?.();
  };

  const handleApplyCrop = (result: CroppedImageResult) => {
    const chosenName = result.file.name || pendingCrop?.fileName || controlledFileName || 'cropped-image.webp';
    if (pendingCrop) {
      if (cropSource && cropSource.src !== pendingCrop.src) {
        revokeObjectUrlIfTracked(cropSource.src);
      }
      setCropSource(pendingCrop);
      setInternalFileName(chosenName);
    }
    const byteSize = result.byteSize || estimateDataUrlBytes(result.dataUrl);
    setThumbnailPreviewUrl(result.thumbnailDataUrl || null);
    setImageDims({ width: result.width, height: result.height });
    setLocalError(null);
    setStatusNotice(
      `Ready · ${result.width} × ${result.height} px (${Math.max(1, Math.round(byteSize / 1024))} KB WebP)`
    );
    setPendingCrop(null);
    onChange(result.dataUrl, {
      width: result.width,
      height: result.height,
      fileName: chosenName,
      byteSize,
      thumbnailDataUrl: result.thumbnailDataUrl,
      thumbnailWidth: result.thumbnailWidth,
      thumbnailHeight: result.thumbnailHeight,
      thumbnailByteSize: result.thumbnailByteSize,
      imageType: result.imageType,
      mimeType: result.mimeType,
      file: result.file,
      blob: result.blob,
    });
  };

  const canAdjustExistingCrop = Boolean(
    cropSource ||
      (value &&
        (value.startsWith('data:') || value.startsWith('blob:') || value.startsWith('/')))
  );

  const handleReopenCropper = () => {
    if (disabled) return;
    if (cropSource) {
      setPendingCrop(cropSource);
    } else if (canAdjustExistingCrop && value) {
      setPendingCrop({
        src: value,
        fileName: controlledFileName || internalFileName || 'image.jpg',
      });
    }
  };

  const handleRemove = () => {
    if (disabled) return;
    if (cropSource) {
      revokeObjectUrlIfTracked(cropSource.src);
      setCropSource(null);
    }
    if (pendingCrop) {
      revokeObjectUrlIfTracked(pendingCrop.src);
      setPendingCrop(null);
    }
    setInternalFileName('');
    setThumbnailPreviewUrl(null);
    setImageDims(null);
    setLocalError(null);
    setStatusNotice(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    if (onRemove) {
      onRemove();
    } else {
      onChange('');
    }
  };

  const displayName = controlledFileName || internalFileName || 'Uploaded image';
  const displayedDims = imageDims
    ? `${imageDims.width} × ${imageDims.height} px`
    : `${resolvedWidth} × ${resolvedHeight} px`;
  const combinedError = localError || externalError;
  const resolvedHint =
    hint ||
    (resolvedMinSourceWidth > 0
      ? `Min width ${resolvedMinSourceWidth} px · Locked ${aspectLabel} crop (${resolvedWidth} × ${resolvedHeight} px WebP)`
      : `Locked ${aspectLabel} crop (${resolvedWidth} × ${resolvedHeight} px WebP)`);

  const cardBorderClass = resolvedSoberTheme ? 'border-slate-300' : 'border-[#BD984B]/40';
  const controlBorderClass = resolvedSoberTheme ? 'border-slate-300' : 'border-[#BD984B]/45';

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={inputId} className="text-xs font-semibold text-[#263238]">
          {label}
          {required ? ' *' : ''}
        </label>
        <span className="text-[11px] font-semibold text-[#075B45] tabular-nums">
          {resolvedWidth} × {resolvedHeight} px · {aspectLabel}
        </span>
      </div>

      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept={acceptedFormats.join(',')}
        disabled={disabled}
        onChange={handleFileInputChange}
        className="sr-only"
      />

      {value ? (
        <div className={`rounded-2xl border bg-[#FAF7F0] p-3 ${cardBorderClass}`}>
          <div className="flex flex-wrap items-center gap-4">
            <img
              src={thumbnailPreviewUrl || value}
              alt={displayName}
              loading="lazy"
              style={
                resolvedVariant === 'avatar'
                  ? undefined
                  : { aspectRatio: `${resolvedWidth} / ${resolvedHeight}` }
              }
              className={`object-cover border bg-[#FFFDF8] shrink-0 ${controlBorderClass} ${
                resolvedVariant === 'avatar'
                  ? 'w-20 h-20 rounded-full'
                  : resolvedVariant === 'banner'
                  ? 'w-28 rounded-xl'
                  : 'w-20 rounded-xl'
              }`}
            />
            <div className="flex-1 min-w-0 space-y-2">
              <div className="space-y-0.5">
                <div className="text-xs font-medium text-[#263238] truncate">
                  {displayName} · {displayedDims}
                </div>
                {statusNotice && (
                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#075B45]">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{statusNotice}</span>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {canAdjustExistingCrop && (
                  <button
                    type="button"
                    onClick={handleReopenCropper}
                    disabled={disabled}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg border bg-[#FFFDF8] font-medium text-[#263238] hover:bg-slate-100 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50 ${controlBorderClass}`}
                  >
                    <Crop className={`w-3.5 h-3.5 ${resolvedSoberTheme ? 'text-[#075B45]' : 'text-[#BD984B]'}`} />
                    <span>Adjust Crop</span>
                  </button>
                )}
                <label
                  htmlFor={inputId}
                  className={`min-h-[36px] px-3 py-1.5 rounded-lg border bg-[#FFFDF8] font-semibold text-[#075B45] hover:bg-[#075B45]/5 inline-flex items-center gap-1.5 ${controlBorderClass} ${
                    disabled ? 'opacity-50 pointer-events-none' : 'cursor-pointer'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{changeLabel}</span>
                </label>
                <button
                  type="button"
                  onClick={handleRemove}
                  disabled={disabled}
                  aria-label="Remove uploaded image"
                  className="min-h-[36px] min-w-[36px] p-1.5 rounded-lg border border-red-200 bg-[#FFFDF8] text-red-700 hover:bg-red-50 flex items-center justify-center cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <label
          htmlFor={inputId}
          onDragOver={(e) => {
            e.preventDefault();
            if (!disabled) setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={`flex ${
            resolvedVariant === 'banner'
              ? 'flex-col items-center justify-center gap-2 p-5 text-center'
              : 'items-center gap-3.5 p-4 text-left'
          } rounded-2xl border-2 border-dashed transition-colors ${
            dragOver
              ? 'border-[#075B45] bg-[#075B45]/10'
              : resolvedSoberTheme
              ? 'border-slate-300 bg-[#FAF7F0] hover:border-[#075B45] hover:bg-[#075B45]/5'
              : 'border-[#BD984B]/55 bg-[#FAF7F0] hover:border-[#075B45] hover:bg-[#075B45]/5'
          } ${disabled ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}`}
        >
          <div className={`w-10 h-10 rounded-xl bg-[#FFFDF8] border flex items-center justify-center text-[#075B45] shrink-0 ${controlBorderClass}`}>
            {loadingFile ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : (
              <ImagePlus className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <div className="text-sm font-semibold text-[#263238]">
              {loadingFile ? 'Opening image cropper...' : ctaLabel}
            </div>
            <div className="text-xs text-[#4E5B61] mt-0.5 tabular-nums">{resolvedHint}</div>
          </div>
        </label>
      )}

      {quickPresets && quickPresets.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-[11px] font-medium text-[#4E5B61] mr-1">Or pick preset:</span>
          {quickPresets.map((qp) => {
            const active = value === qp.url;
            return (
              <button
                key={qp.url}
                type="button"
                disabled={disabled}
                onClick={() => {
                  setInternalFileName(qp.label);
                  setImageDims({ width: resolvedWidth, height: resolvedHeight });
                  setLocalError(null);
                  setStatusNotice(`Selected preset: ${qp.label}`);
                  onChange(qp.url, {
                    width: resolvedWidth,
                    height: resolvedHeight,
                    thumbnailDataUrl: qp.url,
                    imageType: resolvedWidth >= resolvedHeight ? 'landscape' : 'portrait',
                    fileName: qp.label,
                    byteSize: qp.url.length,
                  });
                }}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#075B45] text-[#FAF7F0] border-[#075B45]'
                    : `bg-[#FFFDF8] text-[#263238] hover:bg-slate-100 ${controlBorderClass}`
                }`}
              >
                {qp.label}
              </button>
            );
          })}
        </div>
      )}

      {combinedError && (
        <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
          {combinedError}
        </p>
      )}

      {pendingCrop && (
        <ImageCropperModal
          imageSrc={pendingCrop.src}
          fileName={pendingCrop.fileName}
          targetWidth={resolvedWidth}
          targetHeight={resolvedHeight}
          aspectRatio={resolvedAspect}
          aspectPresets={aspectPresets}
          cropShape={resolvedShape}
          outputFormat={resolvedOutputFormat}
          compressionQuality={resolvedQuality}
          minZoom={minZoom}
          maxZoom={maxZoom}
          allowCropResize={allowCropResize}
          maxDataUrlLength={resolvedMaxBytes}
          maxByteSize={resolvedMaxByteSize}
          thumbnailWidth={resolvedThumbWidth}
          showFaceGuide={resolvedShowFaceGuide}
          faceGuideText={faceGuideText}
          soberTheme={resolvedSoberTheme}
          title={`Crop & Resize ${label} (${aspectLabel})`}
          noticeBanner={pendingCrop.notice ?? cropNoticeBanner}
          onCancel={handleCancelCrop}
          onApply={handleApplyCrop}
        />
      )}
    </div>
  );
}

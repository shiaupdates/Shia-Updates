/**
 * Client-side EXIF Orientation parser & pixel normalization utility.
 * Reads JPEG EXIF Orientation tag (0x0112, values 1..8) and produces a clean,
 * upright object URL (with EXIF stripped via canvas when orientation !== 1)
 * plus accurate upright pixel dimensions.
 */

export type ExifOrientationValue = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export interface NormalizedImageSource {
  src: string;
  objectUrlToRevoke?: string;
  width: number;
  height: number;
  orientationApplied: ExifOrientationValue;
}

/**
 * Parses EXIF Orientation tag (0x0112) from a JPEG File/Blob.
 * Returns 1 when not a JPEG, EXIF is absent, or orientation is already normal.
 */
export async function readJpegExifOrientation(blob: Blob): Promise<ExifOrientationValue> {
  if (blob.type && blob.type !== 'image/jpeg' && blob.type !== 'image/jpg') {
    return 1;
  }

  try {
    // EXIF APP1 header always resides within the first 128 KB of a JPEG
    const slice = blob.slice(0, Math.min(blob.size, 131072));
    const buffer = await slice.arrayBuffer();
    const view = new DataView(buffer);

    if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) {
      return 1;
    }

    let offset = 2;
    const length = view.byteLength;

    while (offset + 4 <= length) {
      const marker = view.getUint16(offset, false);
      offset += 2;

      if (marker === 0xffe1) {
        if (offset + 8 > length) return 1;
        const segmentLength = view.getUint16(offset, false);
        // Check "Exif\0\0" (0x45786966)
        if (view.getUint32(offset + 2, false) !== 0x45786966) {
          offset += segmentLength;
          continue;
        }

        const tiffOffset = offset + 8;
        if (tiffOffset + 8 > length) return 1;
        const byteOrder = view.getUint16(tiffOffset, false);
        const littleEndian = byteOrder === 0x4949;
        if (!littleEndian && byteOrder !== 0x4d4d) return 1;

        const firstIfdOffset = view.getUint32(tiffOffset + 4, littleEndian);
        const ifdStart = tiffOffset + firstIfdOffset;
        if (ifdStart + 2 > length) return 1;

        const tags = view.getUint16(ifdStart, littleEndian);
        for (let i = 0; i < tags; i++) {
          const entryOffset = ifdStart + 2 + i * 12;
          if (entryOffset + 12 > length) break;
          const tagId = view.getUint16(entryOffset, littleEndian);
          if (tagId === 0x0112) {
            const val = view.getUint16(entryOffset + 8, littleEndian);
            if (val >= 1 && val <= 8) {
              return val as ExifOrientationValue;
            }
            return 1;
          }
        }
        return 1;
      }

      if ((marker & 0xff00) !== 0xff00) break;
      if (offset + 2 > length) break;
      const segSize = view.getUint16(offset, false);
      if (segSize < 2) break;
      offset += segSize;
    }
  } catch {
    return 1;
  }

  return 1;
}

function applyExifCanvasTransform(
  ctx: CanvasRenderingContext2D,
  orientation: ExifOrientationValue,
  rawW: number,
  rawH: number
): void {
  switch (orientation) {
    case 2:
      ctx.transform(-1, 0, 0, 1, rawW, 0);
      break;
    case 3:
      ctx.transform(-1, 0, 0, -1, rawW, rawH);
      break;
    case 4:
      ctx.transform(1, 0, 0, -1, 0, rawH);
      break;
    case 5:
      ctx.transform(0, 1, 1, 0, 0, 0);
      break;
    case 6:
      ctx.transform(0, 1, -1, 0, rawH, 0);
      break;
    case 7:
      ctx.transform(0, -1, -1, 0, rawH, rawW);
      break;
    case 8:
      ctx.transform(0, -1, 1, 0, 0, rawW);
      break;
    default:
      break;
  }
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode image file.'));
    img.src = src;
  });
}

/**
 * Loads an image file, reads EXIF orientation, and returns an upright object URL
 * with accurate natural upright width/height (avoiding browser double-rotation).
 */
export async function normalizeImageExifOrientation(file: File): Promise<NormalizedImageSource> {
  const orientation = await readJpegExifOrientation(file);
  const rawUrl = URL.createObjectURL(file);

  if (orientation === 1) {
    try {
      const img = await loadHtmlImage(rawUrl);
      return {
        src: rawUrl,
        objectUrlToRevoke: rawUrl,
        width: img.naturalWidth,
        height: img.naturalHeight,
        orientationApplied: 1,
      };
    } catch (err) {
      URL.revokeObjectURL(rawUrl);
      throw err;
    }
  }

  try {
    // Load via createImageBitmap with imageOrientation: 'none' where supported
    // so we get raw sensor pixels and apply EXIF matrix once cleanly.
    if (typeof createImageBitmap === 'function') {
      try {
        const bitmap = await createImageBitmap(file, { imageOrientation: 'none' });
        const swapAxes = orientation >= 5 && orientation <= 8;
        const rawW = bitmap.width;
        const rawH = bitmap.height;
        const outW = swapAxes ? rawH : rawW;
        const outH = swapAxes ? rawW : rawH;

        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          applyExifCanvasTransform(ctx, orientation, rawW, rawH);
          ctx.drawImage(bitmap, 0, 0);
          bitmap.close();

          const uprightBlob = await new Promise<Blob | null>((resolve) =>
            canvas.toBlob((b) => resolve(b), 'image/png')
          );
          if (uprightBlob) {
            URL.revokeObjectURL(rawUrl);
            const normalizedUrl = URL.createObjectURL(uprightBlob);
            return {
              src: normalizedUrl,
              objectUrlToRevoke: normalizedUrl,
              width: outW,
              height: outH,
              orientationApplied: orientation,
            };
          }
        } else {
          bitmap.close();
        }
      } catch {
        // Browser may reject imageOrientation option on older engines — fall through to <img>
      }
    }

    // Fallback: modern browsers auto-orient <img> per CSS image-orientation: from-image
    const img = await loadHtmlImage(rawUrl);
    return {
      src: rawUrl,
      objectUrlToRevoke: rawUrl,
      width: img.naturalWidth,
      height: img.naturalHeight,
      orientationApplied: orientation,
    };
  } catch (err) {
    URL.revokeObjectURL(rawUrl);
    throw err;
  }
}

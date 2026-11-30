// src/utils/photoCrop.ts
/**
 * Utility for cropping and formatting employee photos to a portrait shoulder-level
 * aspect ratio (4:5) matching the preview in the modal, preventing face distortion.
 */

export interface CropRect {
  sx: number;
  sy: number;
  sWidth: number;
  sHeight: number;
}

/**
 * Computes the source rectangle for an object-cover crop targeting targetRatio (default 4:5 = 0.8).
 * Vertically biases slightly toward the top (15%) to preserve head/hair and crop at shoulders.
 */
export function calculatePortraitCrop(
  srcWidth: number,
  srcHeight: number,
  targetRatio = 0.8
): CropRect {
  const srcRatio = srcWidth / srcHeight;

  if (srcRatio > targetRatio) {
    // Image is wider than target ratio (e.g. 16:9 or 4:3)
    const sHeight = srcHeight;
    const sWidth = srcHeight * targetRatio;
    const sx = Math.max(0, (srcWidth - sWidth) / 2);
    const sy = 0;
    return { sx, sy, sWidth, sHeight };
  } else if (srcRatio < targetRatio) {
    // Image is taller than target ratio
    const sWidth = srcWidth;
    const sHeight = srcWidth / targetRatio;
    const sx = 0;
    // Bias toward upper portion (face and shoulders) rather than cutting the head off
    const sy = Math.max(0, (srcHeight - sHeight) * 0.15);
    return { sx, sy, sWidth, sHeight };
  } else {
    return { sx: 0, sy: 0, sWidth: srcWidth, sHeight: srcHeight };
  }
}

/**
 * Crops an HTMLImageElement to 4:5 portrait and returns a high-resolution JPEG Data URL.
 */
export function cropImageToPortrait(
  img: HTMLImageElement,
  targetRatio = 0.8,
  outputWidth = 800,
  outputHeight = 1000,
  quality = 0.93
): string {
  const sw = img.naturalWidth || img.width || 400;
  const sh = img.naturalHeight || img.height || 500;

  const { sx, sy, sWidth, sHeight } = calculatePortraitCrop(sw, sh, targetRatio);

  const canvas = document.createElement('canvas');
  canvas.width = outputWidth;
  canvas.height = outputHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context not available');
  }

  // White background
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Smooth scaling
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, canvas.width, canvas.height);

  return canvas.toDataURL('image/jpeg', quality);
}

/**
 * Loads an image from URL and returns a cropped 4:5 portrait JPEG Data URL.
 */
export async function getCroppedPortraitDataUrl(
  imageUrl: string,
  targetRatio = 0.8,
  outputWidth = 800,
  outputHeight = 1000
): Promise<string | null> {
  if (!imageUrl || !imageUrl.trim()) return null;

  try {
    const res = await fetch(imageUrl, { method: 'GET', mode: 'cors' });
    if (!res.ok) return null;
    const blob = await res.blob();

    return new Promise((resolve) => {
      const objectUrl = URL.createObjectURL(blob);
      const img = new Image();
      img.crossOrigin = 'anonymous';

      img.onload = () => {
        try {
          const dataUrl = cropImageToPortrait(img, targetRatio, outputWidth, outputHeight);
          URL.revokeObjectURL(objectUrl);
          resolve(dataUrl);
        } catch {
          URL.revokeObjectURL(objectUrl);
          resolve(null);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(null);
      };

      img.src = objectUrl;
    });
  } catch (err) {
    console.warn('Error cropping portrait data URL:', err);
    return null;
  }
}

/**
 * Loads an image from URL and returns a cropped 4:5 portrait JPEG Blob for file download.
 */
export async function getCroppedPortraitBlob(
  imageUrl: string,
  targetRatio = 0.8,
  outputWidth = 800,
  outputHeight = 1000
): Promise<Blob | null> {
  if (!imageUrl || !imageUrl.trim()) return null;

  try {
    const res = await fetch(imageUrl, { method: 'GET', mode: 'cors' });
    if (!res.ok) return null;
    const rawBlob = await res.blob();

    return new Promise((resolve) => {
      const objectUrl = URL.createObjectURL(rawBlob);
      const img = new Image();
      img.crossOrigin = 'anonymous';

      img.onload = () => {
        try {
          const sw = img.naturalWidth || img.width || 400;
          const sh = img.naturalHeight || img.height || 500;
          const { sx, sy, sWidth, sHeight } = calculatePortraitCrop(sw, sh, targetRatio);

          const canvas = document.createElement('canvas');
          canvas.width = outputWidth;
          canvas.height = outputHeight;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            URL.revokeObjectURL(objectUrl);
            resolve(rawBlob);
            return;
          }

          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, sx, sy, sWidth, sHeight, 0, 0, canvas.width, canvas.height);

          canvas.toBlob(
            (croppedBlob) => {
              URL.revokeObjectURL(objectUrl);
              resolve(croppedBlob || rawBlob);
            },
            'image/jpeg',
            0.93
          );
        } catch {
          URL.revokeObjectURL(objectUrl);
          resolve(rawBlob);
        }
      };

      img.onerror = () => {
        URL.revokeObjectURL(objectUrl);
        resolve(rawBlob);
      };

      img.src = objectUrl;
    });
  } catch (err) {
    console.warn('Error cropping portrait blob:', err);
    return null;
  }
}

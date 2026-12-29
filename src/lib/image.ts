const MAX_DIMENSION = 1280;
const MAX_PHOTO_BYTES = 600 * 1024; // 600 KB

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('IMAGE_DECODE_FAILED'));
    };
    img.src = url;
  });
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('IMAGE_ENCODE_FAILED'));
          return;
        }
        resolve(blob);
      },
      'image/jpeg',
      quality
    );
  });
}

/**
 * Resizes an image to at most 1280px on its longest side, redraws onto a fresh canvas
 * (stripping all EXIF/GPS location metadata), and encodes as JPEG quality 0.75 under 600 KB.
 */
export async function preparePhotoJpeg(file: File): Promise<Blob> {
  const img = await loadImageFromFile(file);
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;

  if (!srcWidth || !srcHeight) {
    throw new Error('IMAGE_DECODE_FAILED');
  }

  const longest = Math.max(srcWidth, srcHeight);
  const scale = longest > MAX_DIMENSION ? MAX_DIMENSION / longest : 1;
  const targetWidth = Math.max(1, Math.round(srcWidth * scale));
  const targetHeight = Math.max(1, Math.round(srcHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('IMAGE_ENCODE_FAILED');
  }

  // Fill white background before drawing in case source had transparency (e.g. PNG)
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const qualities = [0.75, 0.65, 0.55];
  for (const q of qualities) {
    const blob = await canvasToJpegBlob(canvas, q);
    if (blob.size <= MAX_PHOTO_BYTES) {
      return blob;
    }
  }

  throw new Error('PHOTO_TOO_LARGE');
}

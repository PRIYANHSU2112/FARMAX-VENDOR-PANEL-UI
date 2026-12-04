import { extensionOf, kindOf } from './files';

export const MAX_SIDE = 1600;
const WEBP_QUALITY = 0.82;

/** Size that fits into `max` × `max`; never enlarged. */
export function targetSize(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height, 1));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

const EXT: Record<string, string[]> = {
  'image/webp': ['webp'],
  'image/jpeg': ['jpg', 'jpeg'],
  'image/png': ['png'],
};

/** The server refuses a file whose name does not match its content. */
export const renamed = (name: string, type: string) => {
  const ext = EXT[type];
  return ext === undefined || ext.includes(extensionOf(name))
    ? name
    : `${name.replace(/\.[a-z0-9]+$/i, '')}.${ext[0]!}`;
};

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

/**
 * Smaller picture for the upload: turned upright, at most `maxSide` px, WebP where the browser can
 * write it. Everything that cannot be decoded is returned unchanged (the server decides).
 */
export async function prepareImage(file: File, maxSide = MAX_SIDE): Promise<File> {
  if (kindOf(file) !== 'image' || typeof createImageBitmap !== 'function') return file;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    return file;
  }
  try {
    const size = targetSize(bitmap.width, bitmap.height, maxSide);
    const canvas = Object.assign(document.createElement('canvas'), size);
    const ctx = canvas.getContext('2d');
    if (ctx === null) return file;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, size.width, size.height);
    let blob = await toBlob(canvas, 'image/webp', WEBP_QUALITY);
    // Old Safari answers PNG here; JPEG has no transparency, so a PNG stays a PNG.
    if (blob === null || blob.type !== 'image/webp')
      blob =
        file.type === 'image/png'
          ? await toBlob(canvas, 'image/png', 1)
          : await toBlob(canvas, 'image/jpeg', 0.85);
    const resized = size.width !== bitmap.width;
    if (blob === null || (!resized && blob.size >= file.size)) return file;
    return new File([blob], renamed(file.name, blob.type), { type: blob.type });
  } finally {
    bitmap.close();
  }
}

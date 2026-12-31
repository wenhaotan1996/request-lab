export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'image/bmp', 'image/svg+xml', 'image/x-icon', 'image/vnd.microsoft.icon'];

export const baseType = (contentType: string) => contentType.split(';')[0].trim().toLowerCase();
/** Image formats browsers can show in an <img>. SVG is safe there because scripts don't run inside images. */
export const isPreviewableImage = (contentType: string) => TYPES.includes(baseType(contentType));

export function toBase64(data: ArrayBuffer | Uint8Array): string {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export type PreviewImage = { src: string; type: string };
export const imageFromBuffer = (buf: ArrayBuffer, contentType: string): PreviewImage | undefined =>
  isPreviewableImage(contentType) && buf.byteLength <= MAX_IMAGE_BYTES ? { src: `data:${baseType(contentType)};base64,${toBase64(buf)}`, type: baseType(contentType) } : undefined;

export const imageExtension = (type: string) => ({ 'image/jpeg': 'jpg', 'image/svg+xml': 'svg', 'image/x-icon': 'ico', 'image/vnd.microsoft.icon': 'ico' } as Record<string, string>)[type] ?? type.replace('image/', '');

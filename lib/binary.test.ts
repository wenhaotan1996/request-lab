import { describe, expect, it } from 'vitest';
import { MAX_IMAGE_BYTES, imageExtension, imageFromBuffer, isPreviewableImage, toBase64 } from './binary';

const bytes = (n: number) => Uint8Array.from({ length: n }, (_, i) => (i * 37 + 11) % 256);

describe('isPreviewableImage', () => {
  it('accepts common web image types, ignoring parameters and case', () => {
    for (const t of ['image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/avif', 'image/svg+xml; charset=utf-8', 'IMAGE/PNG']) expect(isPreviewableImage(t)).toBe(true);
  });
  it('rejects everything else', () => {
    for (const t of ['image/tiff', 'application/pdf', 'text/html', 'application/octet-stream', '']) expect(isPreviewableImage(t)).toBe(false);
  });
});

describe('toBase64', () => {
  it('matches the standard encoding, including across the chunk boundary', () => {
    for (const n of [0, 1, 2, 3, 100, 0x8000, 0x8000 + 1, 100_000]) expect(toBase64(bytes(n))).toBe(Buffer.from(bytes(n)).toString('base64'));
  });
  it('accepts an ArrayBuffer', () => expect(toBase64(bytes(5).buffer)).toBe(Buffer.from(bytes(5)).toString('base64')));
});

describe('image data URLs', () => {
  it('builds a data URL from bytes', () => {
    const img = imageFromBuffer(bytes(4).buffer, 'image/png');
    expect(img).toEqual({ src: `data:image/png;base64,${Buffer.from(bytes(4)).toString('base64')}`, type: 'image/png' });
  });
  it('skips non-images and images over the size limit', () => {
    expect(imageFromBuffer(bytes(4).buffer, 'application/pdf')).toBeUndefined();
    expect(imageFromBuffer(new ArrayBuffer(MAX_IMAGE_BYTES + 1), 'image/png')).toBeUndefined();
  });
});

describe('imageExtension', () => {
  it('picks file extensions for downloads', () => {
    expect(imageExtension('image/jpeg')).toBe('jpg');
    expect(imageExtension('image/svg+xml')).toBe('svg');
    expect(imageExtension('image/png')).toBe('png');
    expect(imageExtension('image/vnd.microsoft.icon')).toBe('ico');
  });
});

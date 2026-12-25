import { describe, expect, it } from 'vitest';
import { isHeicFile, sniffImageKind } from '../../src/ocr/prepare-image.js';

function heicHeader() {
  const bytes = new Uint8Array(12);
  bytes.set([0x00, 0x00, 0x00, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63]);
  return bytes;
}

describe('sniffImageKind', () => {
  it('should detect JPEG, PNG and HEIC headers', () => {
    expect(sniffImageKind(Uint8Array.from([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpeg');
    expect(sniffImageKind(Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0]))).toBe('png');
    expect(sniffImageKind(heicHeader())).toBe('heic');
  });
});

describe('isHeicFile', () => {
  it('should detect HEIC by name, type or magic bytes', () => {
    expect(isHeicFile({ name: 'plan.heic', type: '' })).toBe(true);
    expect(isHeicFile({ name: 'plan.jpg', type: 'image/heic' })).toBe(true);
    expect(isHeicFile({ name: 'plan.jpg', type: 'image/jpeg' }, heicHeader())).toBe(true);
    expect(isHeicFile({ name: 'plan.jpg', type: 'image/jpeg' })).toBe(false);
  });
});

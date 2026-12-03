import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';

const file = readFileSync(new URL('../icon.png', import.meta.url));
const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { icon: string };

describe('icon', () => {
  it('is referenced by the manifest', () => {
    expect(manifest.icon).toBe('icon.png');
  });

  it('is a 128x128 RGBA PNG', () => {
    expect(file.subarray(1, 4).toString()).toBe('PNG');
    expect(file.readUInt32BE(16)).toBe(128);
    expect(file.readUInt32BE(20)).toBe(128);
    expect(file[24]).toBe(8); // bit depth
    expect(file[25]).toBe(6); // RGBA
  });

  it('has a transparent background: the four corners have alpha 0 and some pixels are opaque', () => {
    const chunks: Buffer[] = [];
    for (let at = 8; at < file.length; ) {
      const length = file.readUInt32BE(at);
      if (file.subarray(at + 4, at + 8).toString() === 'IDAT') chunks.push(file.subarray(at + 8, at + 8 + length));
      at += 12 + length;
    }
    const raw = inflateSync(Buffer.concat(chunks));
    const stride = 128 * 4 + 1;
    // Unfilter only the rows we need is not possible in general, so decode every row.
    const px = Buffer.alloc(128 * 128 * 4);
    for (let y = 0; y < 128; y += 1) {
      const filter = raw[y * stride];
      for (let i = 0; i < 128 * 4; i += 1) {
        const cur = raw[y * stride + 1 + i];
        const a = i >= 4 ? px[y * 512 + i - 4] : 0;
        const b = y > 0 ? px[(y - 1) * 512 + i] : 0;
        const c = i >= 4 && y > 0 ? px[(y - 1) * 512 + i - 4] : 0;
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        const paeth = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
        const add = [0, a, b, (a + b) >> 1, paeth][filter] ?? 0;
        px[y * 512 + i] = (cur + add) & 255;
      }
    }
    const alpha = (x: number, y: number) => px[(y * 128 + x) * 4 + 3];
    expect([alpha(0, 0), alpha(127, 0), alpha(0, 127), alpha(127, 127)]).toEqual([0, 0, 0, 0]);
    let opaque = 0;
    for (let i = 3; i < px.length; i += 4) if (px[i] === 255) opaque += 1;
    expect(opaque).toBeGreaterThan(3000);
  });
});

// Dev-time only, not a dependency. Run from a scratch dir with pngjs installed, from the repo root paths below.
// Output of the icon: renders ghost.svg with `npx @resvg/resvg-js-cli`, crops to the drawn ghost, centres it on a transparent square.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

const SRC = 'src/ui/ghost/ghost.svg';
const OUT = 'extension/icon.png';
const resvg = (args) => execFileSync('npx', ['-y', '@resvg/resvg-js-cli', ...args], { stdio: 'inherit' });

resvg(['--fit-width', '1000', SRC, 'big.png']);
const png = PNG.sync.read(readFileSync('big.png'));
let [x0, y0, x1, y1] = [png.width, png.height, -1, -1];
for (let y = 0; y < png.height; y++) for (let x = 0; x < png.width; x++) {
  if (png.data[(y * png.width + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
}
const k = 1000 / 200; // pixels per svg unit
const [bx, by, bw, bh] = [x0 / k, y0 / k, (x1 - x0 + 1) / k, (y1 - y0 + 1) / k];
console.log('drawn bbox (svg units)', { bx, by, bw, bh });
const side = Math.max(bw, bh) * 1.1; // 5% breathing room each side
const vx = bx + bw / 2 - side / 2, vy = by + bh / 2 - side / 2;
let svg = readFileSync(SRC, 'utf8');
svg = svg.replace(/width="200"/, 'width="128"').replace(/height="260"/, 'height="128"')
  .replace(/viewBox="0 0 200 260"/, `viewBox="${vx} ${vy} ${side} ${side}"`);
writeFileSync('square.svg', svg);
resvg(['--fit-width', '128', 'square.svg', OUT]);

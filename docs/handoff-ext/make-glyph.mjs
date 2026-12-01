// Dev-time recipe, not a dependency. Needs paper-jsdom in a scratch dir. Writes the one-colour glyph SVG.
// Then: npx fantasticon <dir with cc-ghost.svg> -o <out> -n cc-ghost -t woff -g json  (codepoint 0xF101).
// Paths below assume the scratch dir is next to the repo; the committed result is extension/fonts/.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import paper from 'paper-jsdom';

const svg = readFileSync('src/ui/ghost/ghost.svg', 'utf8');
const d = (id) => {
  const el = svg.split('<path').find((chunk) => chunk.includes(`id="${id}"`));
  const m = el && el.match(/\sd="([^"]*)"/);
  if (!m) throw new Error(`no path ${id}`);
  return m[1];
};
paper.setup(new paper.Size(200, 260));
const mk = (id) => new paper.CompoundPath({ pathData: d(id), insert: false });
let body = mk('path187').unite(mk('path189')).unite(mk('path6740'));
console.log('children after union', body.children ? body.children.map((c) => Math.round(c.area)) : 1);
// keep only the outer contour: drop interior gaps between outline and fill
if (body.children) {
  const biggest = body.children.reduce((a, b) => (Math.abs(a.area) >= Math.abs(b.area) ? a : b));
  body = new paper.CompoundPath({ children: [biggest.clone()], insert: false });
}
let glyph = body.subtract(mk('eye-left')).subtract(mk('eye-right'));
if (!(glyph instanceof paper.CompoundPath)) glyph = new paper.CompoundPath({ children: [glyph], insert: false });
console.log('children after eyes', glyph.children.map((c) => Math.round(c.area)));
// fit into a square of 1000 units, centred, small margin
const b = glyph.bounds;
const side = Math.max(b.width, b.height);
const scale = 960 / side;
glyph.translate(new paper.Point(-b.center.x, -b.center.y));
glyph.scale(scale, new paper.Point(0, 0));
glyph.translate(new paper.Point(500, 500));
glyph.simplify?.(0);
const out = glyph.pathData;
mkdirSync('out', { recursive: true });
const file = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="1000" viewBox="0 0 1000 1000">\n  <path fill-rule="evenodd" d="${out}"/>\n</svg>\n`;
writeFileSync('out/cc-ghost.svg', file);
console.log('bytes', file.length, 'bounds', glyph.bounds.toString());

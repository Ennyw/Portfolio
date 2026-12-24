// Block letters, as a list of voxels: [x, y, z, colour].

const K = (x, y, z) => (x + 64) + (y + 64) * 256 + (z + 64) * 65536;

class Vox {
  constructor() { this.m = new Map(); }
  set(x, y, z, c) { c == null ? this.m.delete(K(x, y, z)) : this.m.set(K(x, y, z), [x, y, z, c]); return this; }
  box(x0, y0, z0, w, h, d, c) {
    for (let x = x0; x < x0 + w; x++) for (let y = y0; y < y0 + h; y++) for (let z = z0; z < z0 + d; z++) this.set(x, y, z, typeof c === 'function' ? c(x, y, z) : c);
    return this;
  }
  has(x, y, z) { return this.m.has(K(x, y, z)); }
}

const WHITE = '#fbfaf6', POPPY = '#ff5427', COBALT = '#2436f0';

/* ---------- letters: 13 high, 3-block strokes ---------- */
const LETTERS = {
  E: [9, (x, y) => x < 3 || y < 3 || y > 9 || (y > 4 && y < 8 && x < 8)],
  L: [8, (x, y) => x < 3 || y < 3],
  I: [3, () => true],
  O: [10, (x, y) => (x < 3 || x > 6 || y < 3 || y > 9) && !((x === 0 || x === 9) && (y === 0 || y === 12))],
  T: [9, (x, y) => y > 9 || (x > 2 && x < 6)],
  H: [9, (x, y) => x < 3 || x > 5 || (y > 4 && y < 8)],
};
function word(v, text, y0, z0, depth, colour, gap = 2) {
  const w = [...text].reduce((a, c) => a + LETTERS[c][0] + gap, -gap);
  let x0 = -Math.floor(w / 2);
  for (const ch of text) {
    const [lw, f] = LETTERS[ch];
    for (let x = 0; x < lw; x++) for (let y = 0; y < 13; y++) if (f(x, y)) for (let z = 0; z < depth; z++) v.set(x0 + x, y0 + y, z0 + z, colour(z, x0 + x, y));
    x0 += lw + gap;
  }
  return w;
}
export function letters(text, depth = 3) { const v = new Vox(); word(v, text, 0, 0, depth, () => 0); return [...v.m.values()]; }

import { GRID, type Draw } from "./screen";

/** Centres a hand-drawn bitmap and lets its dim pixels shimmer. */
export function drawIcon(rows: readonly string[]): Draw {
  const w = Math.max(...rows.map((r) => r.length));
  const x0 = Math.round((GRID - w) / 2);
  const y0 = Math.round((GRID - rows.length) / 2);
  return (s, t) => {
    rows.forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        if (row[dx] === "#") s.set(x0 + dx, y0 + dy);
        else if (row[dx] === "+")
          s.set(x0 + dx, y0 + dy, 0.3 + 0.4 * Math.max(0, Math.sin(t * 2.4 - dy * 1.3 + dx * 0.5)));
      }
    });
  };
}

type Point = { r: number; a: number };

/** Lit pixels in polar form around the middle LED, ordered so neighbours stay together. */
function points(rows: readonly string[]): Point[] {
  const w = Math.max(...rows.map((r) => r.length));
  const x0 = Math.round((GRID - w) / 2) - 12;
  const y0 = Math.round((GRID - rows.length) / 2) - 12;
  const out: Point[] = [];
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length; x++)
      if (row[x] !== ".") out.push({ r: Math.hypot(x0 + x, y0 + y), a: Math.atan2(y0 + y, x0 + x) });
  });
  return out.sort((p, q) => p.a - q.a || p.r - q.r);
}

const smooth = (k: number) => k * k * (3 - 2 * k);

/**
 * Shows glyph `place()`; between whole numbers the LEDs leave one glyph, swirl
 * around the matrix and land as the next.
 */
export function drawMorph(glyphs: (readonly string[])[], place: () => number): Draw {
  const still = glyphs.map(drawIcon);
  const sets = glyphs.map(points);
  return (s, t) => {
    const at = place();
    const i = Math.min(glyphs.length - 1, Math.floor(at));
    // Hold each glyph for most of its stretch and travel in the middle
    const k = Math.min(1, Math.max(0, (at - i - 0.24) / 0.52));
    if (k === 0) return still[i](s, t);
    if (k === 1) return still[i + 1](s, t);
    const from = sets[i];
    const to = sets[i + 1];
    const n = Math.max(from.length, to.length);
    for (let j = 0; j < n; j++) {
      const p = from[Math.floor((j / n) * from.length)];
      const q = to[Math.floor((j / n) * to.length)];
      const lag = ((j * 7919) % 97) / 97;
      const m = smooth(Math.min(1, Math.max(0, k * 1.5 - lag * 0.5)));
      const away = Math.sin(m * Math.PI);
      let turn = q.a - p.a;
      if (turn > Math.PI) turn -= Math.PI * 2;
      if (turn < -Math.PI) turn += Math.PI * 2;
      const a = p.a + turn * m + away * (1.1 + lag * 0.8);
      const r = p.r + (q.r - p.r) * m + away * (10.5 - (p.r + q.r) / 2) * (0.35 + lag * 0.6);
      s.set(12 + Math.cos(a) * r, 12 + Math.sin(a) * r, 1 - away * 0.35 * lag);
    }
  };
}

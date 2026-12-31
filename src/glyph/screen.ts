import { DIGITS, textColumns } from "./font";

export const GRID = 25;
const C = 12;

/** The Phone (3) matrix: a 25×25 grid masked to a circle of exactly 489 LEDs. */
export const LED_MASK: Uint8Array = (() => {
  const mask = new Uint8Array(GRID * GRID);
  for (let y = 0; y < GRID; y++)
    for (let x = 0; x < GRID; x++)
      mask[y * GRID + x] = (x - C) ** 2 + (y - C) ** 2 <= 153 ? 1 : 0;
  return mask;
})();

/** LED indices in reading order. */
export const LED_ORDER: number[] = Array.from(LED_MASK.keys()).filter((i) => LED_MASK[i]);

export type Draw = (screen: GlyphBuffer, t: number) => void;

export class GlyphBuffer {
  readonly px = new Float32Array(GRID * GRID);

  clear(v = 0) {
    this.px.fill(v);
  }

  set(x: number, y: number, v = 1) {
    x = Math.round(x);
    y = Math.round(y);
    if (x < 0 || y < 0 || x >= GRID || y >= GRID) return;
    this.px[y * GRID + x] = v;
  }

  add(x: number, y: number, v: number) {
    if (x < 0 || y < 0 || x >= GRID || y >= GRID) return;
    const i = y * GRID + x;
    this.px[i] = Math.min(1, this.px[i] + v);
  }

  bitmap(rows: readonly string[], x: number, y: number, v = 1) {
    rows.forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        const c = row[dx];
        if (c === "#") this.set(x + dx, y + dy, v);
        else if (c === "+") this.set(x + dx, y + dy, v * 0.35);
      }
    });
  }

  /** Two or more numerals, left edge at x. */
  bitmapDigits(text: string, x: number, y: number, v = 1) {
    for (const ch of text) {
      if (DIGITS[ch]) this.bitmap(DIGITS[ch], x, y, v);
      x += 5;
    }
  }

  /** A numeral that inverts whatever is behind it. */
  knockout(ch: string, x: number, y: number) {
    DIGITS[ch]?.forEach((row, dy) => {
      for (let dx = 0; dx < row.length; dx++) {
        if (row[dx] !== "#") continue;
        const i = (y + dy) * GRID + x + dx;
        this.px[i] = this.px[i] > 0.5 ? 0 : 1;
      }
    });
  }

  /** Scrolls text through the matrix; offset in LEDs. */
  marquee(text: string, y: number, offset: number) {
    const cols = textColumns(text);
    const span = cols.length + GRID;
    const shift = Math.floor(offset % span);
    for (let i = 0; i < cols.length; i++) {
      const x = GRID - shift + i;
      if (x < 0 || x >= GRID) continue;
      for (let b = 0; b < 8; b++) if (cols[i] & (1 << b)) this.set(x, y + b);
    }
  }

  text(text: string, y: number, v = 1) {
    const cols = textColumns(text);
    if (cols[cols.length - 1] === 0) cols.pop();
    const x0 = Math.round((GRID - cols.length) / 2);
    cols.forEach((c, i) => {
      for (let b = 0; b < 8; b++) if (c & (1 << b)) this.set(x0 + i, y + b, v);
    });
  }
}

/**
 * What the LEDs are actually emitting. Eases toward the drawn frame so pixels
 * decay like real LEDs, and layers the power-on wipe and touch ripples on top.
 */
export class GlyphPanel {
  readonly buffer = new GlyphBuffer();
  readonly lit = new Float32Array(GRID * GRID);
  private ripples: { x: number; y: number; t: number }[] = [];
  /** 0 = dark, 1 = fully booted. */
  power = 1;

  ripple(x: number, y: number, t: number) {
    this.ripples.push({ x, y, t });
    if (this.ripples.length > 4) this.ripples.shift();
  }

  step(draw: Draw, t: number, dt: number) {
    const { buffer, lit } = this;
    buffer.clear();
    draw(buffer, t);
    this.ripples = this.ripples.filter((r) => t - r.t < 1.1);
    const k = 1 - Math.exp(-dt * 16);
    const wipe = this.power * 34 - 4;
    for (const i of LED_ORDER) {
      const x = i % GRID;
      const y = (i / GRID) | 0;
      let v = buffer.px[i];
      for (const r of this.ripples) {
        const age = t - r.t;
        const d = Math.hypot(x - r.x, y - r.y) - age * 24;
        if (Math.abs(d) < 1.6) v = Math.max(v, (1 - Math.abs(d) / 1.6) * (1 - age / 1.1));
      }
      if (this.power < 1) {
        const d = Math.hypot(x - C, y - C) * 2 - wipe;
        v = d > 0 ? 0 : d > -4 ? 1 : v;
      }
      lit[i] += (v - lit[i]) * k;
    }
  }
}

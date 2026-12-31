import { GRID, LED_ORDER, type Draw, type GlyphBuffer } from "./screen";
import { drawAsleep, drawLoading } from "./toys";

type Frame = Float32Array | "loading" | "failed";
const frames = new Map<string, Frame>();

/** Pictures are kept at twice the matrix resolution so they stay clear at any angle. */
const SIZE = GRID * 2;
const HALF = SIZE / 2;

/** Averages an image down to brightness, stretched to use the full range. */
function sample(img: HTMLImageElement): Float32Array {
  // Halving in steps averages every pixel; one big jump would skip most of them
  let from: CanvasImageSource = img;
  const side = Math.min(img.naturalWidth, img.naturalHeight);
  let crop = [(img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side];
  let ctx: CanvasRenderingContext2D | null = null;
  for (let size = SIZE * 4; size >= SIZE; size /= 2) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("No 2D canvas");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(from, crop[0], crop[1], crop[2], crop[3], 0, 0, size, size);
    from = canvas;
    crop = [0, 0, size, size];
  }
  const { data } = ctx!.getImageData(0, 0, SIZE, SIZE);
  const out = new Float32Array(SIZE * SIZE);
  const seen: number[] = [];
  for (let i = 0; i < out.length; i++) {
    const [r, g, b, a] = data.subarray(i * 4, i * 4 + 4);
    out[i] = ((r * 0.3 + g * 0.59 + b * 0.11) / 255) * (a / 255);
    // The corners never reach the round matrix, so they get no say in the contrast
    if (Math.hypot((i % SIZE) + 0.5 - HALF, ((i / SIZE) | 0) + 0.5 - HALF) < HALF) seen.push(out[i]);
  }
  seen.sort((x, y) => x - y);
  const low = seen[Math.floor(seen.length * 0.04)];
  const range = Math.max(0.08, seen[Math.floor(seen.length * 0.96)] - low);
  return out.map((v) => Math.max(0, Math.min(1, (v - low) / range)) ** 1.25);
}

/** Puts a picture on the matrix, turned about its centre. The LEDs themselves stay put. */
function project(s: GlyphBuffer, frame: Float32Array, angle: number) {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const at = (x: number, y: number) =>
    frame[Math.max(0, Math.min(SIZE - 1, y)) * SIZE + Math.max(0, Math.min(SIZE - 1, x))];
  for (const i of LED_ORDER) {
    const dx = ((i % GRID) - 12) * 2;
    const dy = (((i / GRID) | 0) - 12) * 2;
    const x = HALF - 0.5 + dx * cos + dy * sin;
    const y = HALF - 0.5 - dx * sin + dy * cos;
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;
    s.px[i] =
      (at(x0, y0) * (1 - fx) + at(x0 + 1, y0) * fx) * (1 - fy) +
      (at(x0, y0 + 1) * (1 - fx) + at(x0 + 1, y0 + 1) * fx) * fy;
  }
}

function load(url: string) {
  // A long listening session should not keep every cover
  if (frames.size > 12) frames.clear();
  frames.set(url, "loading");
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.onload = () => {
    try {
      frames.set(url, sample(img));
    } catch {
      frames.set(url, "failed");
    }
  };
  img.onerror = () => frames.set(url, "failed");
  img.src = url;
}

/** Album or game art, shown the only way the matrix can. */
export function drawCover(url: string, fallback: Draw, angle?: (t: number) => number): Draw {
  return (s, t) => {
    if (!frames.has(url)) load(url);
    const frame = frames.get(url);
    if (frame instanceof Float32Array) project(s, frame, angle?.(t) ?? 0);
    else if (frame === "failed") fallback(s, t);
    else drawLoading(s, t);
  };
}

/** Seconds per turn. A real LP takes 1.8, too fast to recognise a cover this small. */
const TURN = 7;
const platter = { url: "", angle: 0, speed: 0, last: 0 };

/** The same art as a record: it starts upright, runs up to speed, and has a spindle through it. */
export function drawRecord(url: string, fallback: Draw): Draw {
  // Time stands still under reduced motion, which leaves the cover upright
  const cover = drawCover(url, fallback, (t) => {
    if (platter.url !== url) Object.assign(platter, { url, angle: 0, speed: 0, last: t });
    const dt = Math.max(0, Math.min(0.1, t - platter.last));
    platter.last = t;
    platter.speed += (1 - platter.speed) * (1 - Math.exp(-dt * 1.2));
    platter.angle = (platter.angle + (dt * platter.speed * Math.PI * 2) / TURN) % (Math.PI * 2);
    return platter.angle;
  });
  return (s, t) => {
    cover(s, t);
    if (!(frames.get(url) instanceof Float32Array)) return;
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) s.set(12 + x, 12 + y, x || y ? 0 : 1);
  };
}

/** Discord's own status shapes: a full dot, a crescent, a bar. */
export function drawStatus(status: string): Draw {
  if (status === "offline") return drawAsleep;
  return (s, t) => {
    const glow = 0.86 + 0.14 * Math.sin(t * 2.4);
    for (const i of LED_ORDER) {
      const x = (i % GRID) - 12;
      const y = ((i / GRID) | 0) - 12;
      if (x * x + y * y > 58) continue;
      if (status === "idle" && (x + 4) ** 2 + (y + 4) ** 2 <= 34) continue;
      if (status === "dnd" && Math.abs(y) <= 1 && Math.abs(x) <= 4) continue;
      s.px[i] = glow;
    }
  };
}

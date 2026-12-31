/*
 * What drifts behind the page: an unlit LED lattice the size of the window, and specks that
 * light it as they pass. Gusts brush it in faint patches. All of it rides the same wind as the waterfront in the
 * footer, and is stirred by the pointer and by scrolling.
 */
import { weather, windAcross } from "@/live/weather";

/** Distance between LEDs, in CSS pixels. */
const PITCH = 13;
const REACH = 150;
const HUSHED = 0.15;

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** 0.3 far, 1 near: sets speed, brightness and how much scrolling moves it. */
  depth: number;
  seed: number;
}

interface Surface {
  canvas: HTMLCanvasElement;
  /** Fixed behind the page, so covered whenever a section's own surface fills the window. */
  base: boolean;
}

const surfaces = new Set<Surface>();
let motes: Mote[] = [];
let cols = 0;
let rows = 0;
let width = 0;
let height = 0;
/** Where each LED is heading this frame, and what it shows. */
let goal = new Float32Array(0);
let lit = new Float32Array(0);
/** LEDs with text in front of them, kept too dim to be mistaken for a full stop. */
let quiet = new Uint8Array(0);
let words: Element[] = [];
let looked = -Infinity;
let raf = 0;
let last = 0;
let scrolled = 0;
let still = false;
let stop: (() => void) | null = null;
const air = { wind: 4, rain: 0, snow: 0 };
const hand = { x: -999, y: -999, vx: 0, vy: 0, glow: 0, at: -9999 };
let drift = 0;

const light = (x: number, y: number, v: number) => {
  const c = Math.floor(x / PITCH);
  const r = Math.floor(y / PITCH);
  if (c < 0 || r < 0 || c >= cols || r >= rows) return;
  const i = r * cols + c;
  if (goal[i] < v) goal[i] = v;
};

/** A near speck is bright enough to spill onto the LEDs around it. */
const glint = (x: number, y: number, v: number, near: boolean) => {
  light(x, y, v);
  if (!near) return;
  light(x - PITCH, y, v * 0.4);
  light(x + PITCH, y, v * 0.4);
  light(x, y - PITCH, v * 0.4);
  light(x, y + PITCH, v * 0.4);
};

/** Gusts crossing the lattice, and the LEDs around the pointer. */
function brush(t: number) {
  const reach = 1 / (REACH * 0.9);
  for (let r = 0; r < rows; r++) {
    const y = (r + 0.5) * PITCH;
    for (let c = 0; c < cols; c++) {
      const x = (c + 0.5) * PITCH;
      const u = x - drift;
      const gust = Math.sin(u * 0.0061 + y * 0.0023) + Math.sin(u * 0.0037 - y * 0.0085 + t * 0.11) + Math.sin(y * 0.0049 + t * 0.07);
      let v = gust > 1.1 ? (gust - 1.1) * 0.17 : 0;
      const d = Math.hypot(x - hand.x, y - hand.y) * reach;
      if (d < 1) v += (1 - d) ** 2 * 0.6 * hand.glow;
      const i = r * cols + c;
      if (goal[i] < v) goal[i] = v;
    }
  }
}

function hush(now: number) {
  const search = now - looked > 700;
  if (!search && window.scrollY === scrolled) return;
  if (search) {
    looked = now;
    // Panels are solid, so nothing shows through behind their text
    words = Array.from(document.querySelectorAll("main :is(h1, h2, p, button, figure, dl, li a)")).filter((e) => !e.closest(".panel"));
  }
  quiet.fill(0);
  for (const e of words) {
    const b = e.getBoundingClientRect();
    if (b.bottom < 0 || b.top > height || !b.width) continue;
    const right = Math.min(cols - 1, Math.floor(b.right / PITCH));
    const bottom = Math.min(rows - 1, Math.floor(b.bottom / PITCH));
    for (let r = Math.max(0, Math.floor(b.top / PITCH)); r <= bottom; r++)
      for (let c = Math.max(0, Math.floor(b.left / PITCH)); c <= right; c++) quiet[r * cols + c] = 1;
  }
}

function size() {
  width = window.innerWidth;
  // The tallest the window gets once a phone browser hides its bars
  height = Math.max(window.innerHeight, ...Array.from(surfaces, (s) => s.canvas.clientHeight));
  cols = Math.ceil(width / PITCH);
  rows = Math.ceil(height / PITCH);
  goal = new Float32Array(cols * rows);
  lit = new Float32Array(cols * rows);
  quiet = new Uint8Array(cols * rows);
  looked = -Infinity;
  const count = Math.min(260, Math.round((width * height) / 9500));
  motes = Array.from({ length: count }, (_, i) => ({
    x: Math.random() * width,
    y: Math.random() * height,
    vx: 0,
    vy: 0,
    depth: 0.3 + 0.7 * (i / count) ** 1.6,
    seed: Math.random() * 100,
  }));
  const dpr = Math.min(window.devicePixelRatio, 2);
  for (const { canvas } of surfaces) {
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
  }
  if (still) paint(0);
}

function step(dt: number, t: number) {
  const now = weather.get().data;
  const ease = 1 - Math.exp(-dt * 0.8);
  air.wind += ((now ? windAcross(now) : 4) - air.wind) * ease;
  air.rain += ((now?.rain ?? 0) - air.rain) * ease;
  air.snow += ((now?.snow ?? 0) - air.snow) * ease;

  hush(performance.now());
  // A jump to another page or section is not a movement
  const moved = window.scrollY - scrolled;
  scrolled = window.scrollY;
  const lift = Math.abs(moved) < height ? moved : 0;

  drift += dt * (8 + air.wind * 2.2);
  hand.glow += ((performance.now() - hand.at < 900 ? 1 : 0) - hand.glow) * (1 - Math.exp(-dt * 3));
  brush(t);

  const calm = Math.exp(-dt * 1.3);
  const drops = motes.length * air.rain * 0.7;
  const flakes = motes.length * air.snow * 0.9;
  motes.forEach((m, i) => {
    // Spread evenly over near and far
    const rank = (i * 0.618034 * motes.length) % motes.length;
    const drop = rank < drops;
    const flake = !drop && rank < flakes;
    const gust = 1 + 0.5 * Math.sin(m.x * 0.004 - t * 0.5) + 0.3 * Math.sin(m.y * 0.007 + t * 0.31);
    const across = air.wind * (drop ? 7 : 1.7 * gust) + Math.sin(t * 0.37 + m.seed) * 7;
    const down = drop ? 620 : flake ? 46 : Math.cos(t * 0.29 + m.seed * 1.7) * 6 - 3;

    const near = 1 - Math.hypot(m.x - hand.x, m.y - hand.y) / REACH;
    if (near > 0) {
      m.vx += hand.vx * near * 0.16;
      m.vy += hand.vy * near * 0.16;
    }
    m.vx *= calm;
    m.vy *= calm;

    const dx = (across * m.depth + m.vx) * dt;
    const dy = (down * m.depth + m.vy) * dt - lift * m.depth * 0.45;
    // Every LED on the way lights, so speed shows as a streak
    const steps = Math.min(40, Math.ceil(Math.hypot(dx, dy) / PITCH)) || 1;
    const glow = (0.25 + 0.75 * m.depth) * (drop ? 0.6 : 0.78 + 0.22 * Math.sin(t * 0.9 + m.seed * 3));
    for (let k = 1; k <= steps; k++) glint(m.x + (dx * k) / steps, m.y + (dy * k) / steps, glow, m.depth > 0.72 && !drop);
    m.x = (m.x + dx + width) % width;
    m.y = (m.y + dy + height * 2) % height;
  });
  hand.vx *= Math.exp(-dt * 9);
  hand.vy *= Math.exp(-dt * 9);

  const rise = 1 - Math.exp(-dt * 14);
  const fall = 1 - Math.exp(-dt * 3.2);
  for (let i = 0; i < lit.length; i++) {
    if (quiet[i] && goal[i] > HUSHED) goal[i] = HUSHED;
    lit[i] += (goal[i] - lit[i]) * (goal[i] > lit[i] ? rise : fall);
    goal[i] = 0;
  }
}

function paint(t: number) {
  if (still) {
    goal.fill(0);
    brush(0);
    for (const m of motes) glint(m.x, m.y, 0.25 + 0.6 * m.depth, m.depth > 0.72);
    // Text scrolls past a still picture, so all of it stays dim
    for (let i = 0; i < lit.length; i++) lit[i] = Math.min(HUSHED * 2, goal[i]);
    goal.fill(0);
  }
  const views = Array.from(surfaces, (s) => ({ ...s, box: s.canvas.getBoundingClientRect() })).filter(
    ({ box }) => still || (box.bottom > 0 && box.top < window.innerHeight),
  );
  const covered = !still && views.some((v) => !v.base && v.box.top <= 0 && v.box.bottom >= window.innerHeight);
  for (const { canvas, base } of views) {
    if (base && covered) continue;
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    const dpr = canvas.width / width;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // Ink follows the theme, and is white wherever the page is black glass
    ctx.fillStyle = getComputedStyle(canvas).color;
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const v = lit[r * cols + c];
        if (v < 0.03) continue;
        const s = Math.round((2 + v * 4) * dpr);
        ctx.globalAlpha = v * 0.5;
        ctx.fillRect(Math.round((c + 0.5) * PITCH * dpr - s / 2), Math.round((r + 0.5) * PITCH * dpr - s / 2), s, s);
      }
  }
  last = t;
}

function loop(now: number) {
  raf = requestAnimationFrame(loop);
  // 40 frames a second is plenty for LEDs
  if (now - last < 24) return;
  step(Math.min(0.06, (now - last) / 1000), now / 1000);
  paint(now);
}

function start() {
  const move = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    hand.x = e.clientX;
    hand.y = e.clientY;
    hand.at = performance.now();
    hand.vx = Math.max(-60, Math.min(60, hand.vx + e.movementX));
    hand.vy = Math.max(-60, Math.min(60, hand.vy + e.movementY));
  };
  // Phone browsers resize the window as their bars slide away; only a new width starts over
  const resize = () => {
    if (window.innerWidth !== width || window.innerHeight > height) size();
  };
  const theme = new MutationObserver(() => still && paint(0));
  theme.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  const unwatch = weather.subscribe(() => {});
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("resize", resize);
  scrolled = window.scrollY;
  if (!still) raf = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(raf);
    theme.disconnect();
    unwatch();
    window.removeEventListener("pointermove", move);
    window.removeEventListener("resize", resize);
  };
}

/** Shows the drifting specks on a canvas. Every canvas shows the same ones, in its own ink. */
export function showMotes(canvas: HTMLCanvasElement, base: boolean, reduced: boolean) {
  const surface = { canvas, base };
  surfaces.add(surface);
  still = reduced;
  size();
  stop ??= start();
  return () => {
    surfaces.delete(surface);
    if (!surfaces.size) {
      stop?.();
      stop = null;
    }
  };
}

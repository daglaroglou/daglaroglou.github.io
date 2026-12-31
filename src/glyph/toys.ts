import { athensTime } from "@/live/clock";
import { contributions, desktop, isFresh, presence } from "@/live/feeds";
import { useSyncExternalStore } from "react";
import { HEART } from "./icons";
import { GRID, LED_MASK, LED_ORDER, type Draw, type GlyphBuffer } from "./screen";

export interface GlyphToy {
  id: string;
  /** Says what the matrix is showing right now. */
  label: () => string;
  draw: Draw;
}

/** Seconds ticking round the rim, hours and minutes in the middle. */
const drawClock: Draw = (s) => {
  const { h, m, s: sec } = athensTime(Date.now());
  const blink = Date.now() % 1000 < 500;
  s.bitmapDigits(h, 1, 9);
  s.bitmapDigits(m, 15, 9);
  if (blink) {
    s.set(12, 11);
    s.set(12, 13);
  }
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const v = i === sec ? 1 : i < sec ? 0.32 : 0;
    const y = 12 + Math.sin(a) * 11.6;
    if (v && Math.abs(y - 12) > 4.6) s.set(12 + Math.cos(a) * 11.6, y, v);
  }
};

/** Mirrored waveform. Swings while Spotify is playing, idles when it is not. */
export const drawWave: Draw = (s, t) => {
  const playing = presence.get().data?.listening_to_spotify;
  const gain = playing ? 8.5 : 2.4;
  for (let x = 0; x < GRID; x++) {
    const env = Math.exp(-(((x - 12) / 7.5) ** 2));
    const n =
      Math.abs(Math.sin(x * 1.9 + t * 5.1) * 0.6 + Math.sin(x * 0.73 - t * 3.3) * 0.5) *
      (0.65 + 0.35 * Math.sin(t * 2.2 + x));
    const h = Math.round(env * n * gain);
    for (let y = -h; y <= h; y++) s.set(x, 12 + y);
    s.set(x, 12);
  }
};

const drawName: Draw = (s, t) => s.marquee("daglaroglou", 8, t * 11);

/** One LED per day, oldest first, brightness by commits. */
const drawYear: Draw = (s, t) => {
  const days = contributions.get().data?.contributions;
  if (!days) return drawLoading(s, t);
  const offset = Math.floor((LED_ORDER.length - days.length) / 2);
  days.forEach((d, i) => {
    const led = LED_ORDER[i + offset];
    if (led !== undefined) s.px[led] = d.level ? 0.16 + d.level * 0.21 : 0.05;
  });
  const today = LED_ORDER[days.length - 1 + offset];
  if (today !== undefined) s.px[today] = 0.5 + 0.5 * Math.sin(t * 4);
};

export const drawLoading: Draw = (s, t) => {
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const phase = (((t * 1.2 - i / 8) % 1) + 1) % 1;
    s.set(12 + Math.cos(a) * 5, 12 + Math.sin(a) * 5, 1 - phase);
  }
};

/** Sloshing liquid with the number knocked out of it, like the battery toy. */
export function drawLevel(percent: number, seed = 0): Draw {
  return (s, t) => {
    const p = Math.max(0, Math.min(100, percent));
    const surface = GRID - (p / 100) * GRID;
    for (let y = 0; y < GRID; y++)
      for (let x = 0; x < GRID; x++) {
        const wave =
          Math.sin(x * 0.42 + t * 2.1 + seed) * 0.9 + Math.sin(x * 0.21 - t * 1.4 + seed) * 0.6;
        if (y >= surface + wave) s.px[y * GRID + x] = 0.92;
      }
    const label = String(Math.round(p));
    const w = label.length * 5 - 1;
    let x0 = Math.round((GRID - w) / 2);
    for (const ch of label) {
      s.knockout(ch, x0, 9);
      x0 += 5;
    }
  };
}

/** Machine asleep. */
export const drawAsleep: Draw = (s, t) => {
  const z = ["####", "..#.", ".#..", "####"];
  const small = ["###", ".#.", "###"];
  const k = (t * 0.55) % 3;
  if (k > 0.2) s.bitmap(small, 6, 15, 0.45);
  if (k > 0.9) s.bitmap(z, 11, 10, 0.7);
  if (k > 1.6) s.bitmap(["#####", "...#.", "..#..", ".#...", "#####"], 15, 3, 1);
};

const drawDesktop: Draw = (s, t) => {
  const stats = desktop.get().data;
  if (stats && isFresh(stats)) drawLevel(stats.cpu_usage)(s, t);
  else drawAsleep(s, t);
};

const drawHeart: Draw = (s, t) => {
  const beat = Math.max(0, Math.sin(t * 5.2)) ** 6;
  s.bitmap(HEART, 5, 6);
  if (beat > 0.35)
    for (let y = 1; y < 24; y++)
      for (let x = 1; x < 24; x++) {
        const i = y * GRID + x;
        if (s.px[i] === 0 && (s.px[i - 1] === 1 || s.px[i + 1] === 1 || s.px[i + GRID] === 1))
          s.px[i] = 0.4 * beat;
      }
};

export const TOYS: GlyphToy[] = [
  {
    id: "clock",
    label: () => "The time in Thessaloniki",
    draw: drawClock,
  },
  {
    id: "wave",
    label: () => {
      const sp = presence.get().data?.spotify;
      return sp ? `Playing ${sp.song} by ${sp.artist}` : "Nothing playing on Spotify";
    },
    draw: drawWave,
  },
  {
    id: "year",
    label: () => {
      const n = contributions.get().data?.total.lastYear;
      return n == null ? "A year of contributions" : `${n} contributions this year`;
    },
    draw: drawYear,
  },
  {
    id: "desktop",
    label: () => {
      const st = desktop.get().data;
      return st && isFresh(st) ? `Desktop CPU at ${Math.round(st.cpu_usage)}%` : "Desktop is asleep";
    },
    draw: drawDesktop,
  },
  { id: "name", label: () => "The usual username", draw: drawName },
  { id: "heart", label: () => "Thanks for stopping by", draw: drawHeart },
];

/* ------------------------------------------------- which toy is selected */

let index = 0;
const listeners = new Set<() => void>();

export const glyphSelection = {
  get: () => index,
  next() {
    index = (index + 1) % TOYS.length;
    listeners.forEach((l) => l());
  },
  subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};

export const useGlyphToy = () =>
  TOYS[useSyncExternalStore(glyphSelection.subscribe, glyphSelection.get)];

export const isLed = (x: number, y: number) =>
  x >= 0 && y >= 0 && x < GRID && y < GRID && LED_MASK[y * GRID + x] === 1;

export type { GlyphBuffer };

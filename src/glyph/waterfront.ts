/*
 * Thessaloniki's waterfront for the LED wall: Olympus across the gulf, the city, the
 * White Tower and the sea, under a sun or moon placed by the clock and the weather outside.
 */
import { windAcross, type Weather } from "@/live/weather";

const LAT = (40.63 * Math.PI) / 180;
const LON = 22.95;
const SYNODIC = 29.530588;
const NEW_MOON = Date.UTC(2000, 0, 6, 18, 14);

const noise = (n: number) => {
  const r = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return r - Math.floor(r);
};
const clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Where the sun is over the city: `up` is 1 at today's noon height, 0 on the horizon. */
export function sky(ms: number) {
  const d = new Date(ms);
  const day = (ms - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86_400_000;
  const tilt = ((-23.44 * Math.PI) / 180) * Math.cos((2 * Math.PI * (day + 10)) / 365.25);
  const hours = d.getUTCHours() + d.getUTCMinutes() / 60 + LON / 15;
  const angle = ((((hours - 12 + 36) % 24) - 12) * Math.PI) / 12;
  const half = Math.acos(-Math.tan(LAT) * Math.tan(tilt));
  const height = Math.sin(LAT) * Math.sin(tilt) + Math.cos(LAT) * Math.cos(tilt) * Math.cos(angle);
  const noon = Math.sin(LAT) * Math.sin(tilt) + Math.cos(LAT) * Math.cos(tilt);
  const isDay = Math.abs(angle) < half;
  // Hours since sunset over the length of the night
  const sinceSet = (angle - half + Math.PI * 2) % (Math.PI * 2);
  const across = isDay ? (angle / half + 1) / 2 : sinceSet / (Math.PI * 2 - 2 * half);
  return {
    isDay,
    /** 0 rising, 1 setting. */
    across,
    up: isDay ? height / noon : Math.sin(across * Math.PI),
    /** 0 at noon, 1 once it is properly dark. */
    dark: clamp(0.5 - height * 4),
    /** 0 new, 0.5 full. */
    phase: ((((ms - NEW_MOON) / 86_400_000) % SYNODIC) + SYNODIC) % SYNODIC / SYNODIC,
  };
}

// "#" lit stone, "o" window, "." see-through
const TOWER = [
  "......#......",
  "......#......",
  "......#......",
  "....#.#.#....",
  "....#####....",
  "....##o##....",
  "....#####....",
  "#.#.#.#.#.#.#",
  "#############",
  ".###########.",
  ".###o###o###.",
  ".###########.",
  ".###########.",
  ".#####o#####.",
  ".###########.",
  ".###########.",
  ".##o#####o##.",
  ".###########.",
  ".#####o#####.",
  "#############",
];
const TOWER_SMALL = [
  "....#....",
  "....#....",
  "..#.#.#..",
  "..#####..",
  "..##o##..",
  "#.#.#.#.#",
  "#########",
  ".#######.",
  ".##o#o##.",
  ".#######.",
  ".#######.",
  ".###o###.",
  ".#######.",
  "#########",
];

const NONE = 0;
const HILL = 1;
const CITY = 2;
const PANE = 3;
const STONE = 4;
const HOLE = 5;
const OUTLINE = 6;

export interface Waterfront {
  /** Writes one frame of brightness, 0 to 1 per LED. `t` standing still holds the scene still. */
  draw: (out: Float32Array, now: number, t: number, weather: Weather | null) => void;
}

/** The weather as the scene uses it: every value can be eased from one report to the next. */
function conditions(w: Weather | null) {
  if (!w) return { cloud: 0, rain: 0, snow: 0, fog: 0, wind: 6, across: 4, rough: 0.2 };
  const waves = w.waves ?? (w.wind / 55) ** 1.5;
  return {
    cloud: w.cloud,
    rain: w.rain,
    snow: w.snow,
    fog: w.fog ? 1 : 0,
    wind: w.wind,
    across: windAcross(w),
    // A 1.2 m sea is as bad as the inner gulf gets
    rough: clamp((waves / 1.2) ** 0.6),
  };
}

export function buildWaterfront(cols: number, rows: number): Waterfront {
  const shore = Math.round(rows * 0.76);
  const kind = new Uint8Array(cols * rows);
  const put = (x: number, y: number, k: number) => {
    if (x >= 0 && y >= 0 && x < cols && y < rows) kind[y * cols + x] = k;
  };

  // Olympus, far across the gulf, with open water beyond it for the sunset
  const peak = Math.round(cols * 0.73);
  for (let x = Math.round(cols * 0.5); x < cols; x++) {
    const d = Math.abs(x - peak) / (cols * 0.165);
    const h = Math.max(0, 1 - d) ** 1.25 * rows * 0.3 + noise(x) * 1.6 * (1 - Math.min(1, d));
    for (let y = 0; y < h; y++) put(x, shore - 1 - y, HILL);
  }

  // Apartment blocks along the seafront
  let x = Math.round(cols * 0.14);
  for (let n = 0; x < cols * 0.55; n++) {
    const w = 4 + Math.floor(noise(n) * 4);
    const h = Math.round(rows * (0.14 + noise(n + 40) * 0.17));
    for (let dx = 0; dx < w; dx++)
      for (let dy = 0; dy < h; dy++) {
        const pane = dy > 0 && dy < h - 1 && dy % 2 === 1 && dx % 2 === 1 && dx < w - 1;
        put(x + dx, shore - 1 - dy, pane ? PANE : CITY);
      }
    x += w + (noise(n + 90) > 0.7 ? 1 : 0);
  }

  // The tower stands in front, with a one-LED dark outline so nothing merges with it
  const tower = rows >= 28 ? TOWER : TOWER_SMALL;
  const tx = Math.round(cols * 0.38 - tower[0].length / 2);
  const ty = shore - tower.length;
  for (let dy = -1; dy < tower.length; dy++)
    for (let dx = -1; dx <= tower[0].length; dx++) {
      const c = tower[dy]?.[dx] ?? ".";
      const beside = [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => (tower[dy + a]?.[dx + b] ?? ".") !== "."));
      if (c !== ".") put(tx + dx, ty + dy, c === "o" ? HOLE : STONE);
      else if (beside) put(tx + dx, ty + dy, OUTLINE);
    }

  const radius = rows >= 28 ? 3.4 : 2.6;
  const pole = tx + tower[0].indexOf("#");

  const clouds = Array.from({ length: Math.round(cols / 3.6) }, (_, n) => ({
    x: noise(n * 3.1 + 5),
    half: 4 + noise(n + 200) * 6,
    tall: 2.2 + noise(n + 300) * 2.8,
    base: Math.round(shore * (0.16 + noise(n + 400) * 0.36)),
    speed: 0.7 + noise(n + 500) * 0.6,
    lean: noise(n + 600) - 0.5,
  }));
  // Every row of the sea starts its swell somewhere else, so they never line up into stripes
  const offset = Array.from({ length: rows }, (_, y) => noise(y * 3.7) * Math.PI * 2);
  const mask = new Uint8Array(cols * rows);

  /** Flat-bottomed clouds, more of them and wider as the cover grows, closing into a deck. */
  const drawClouds = (cover: number, drift: number) => {
    mask.fill(0);
    clouds.forEach((c, n) => {
      const grown = clamp(cover * (clouds.length + 2) - n);
      if (!grown) return;
      const half = c.half * grown * (0.8 + cover * 0.4);
      const span = cols + 28;
      const mid = ((((c.x * span + drift * c.speed) % span) + span) % span) - 14;
      for (let px = Math.max(0, Math.ceil(mid - half)); px <= Math.min(cols - 1, mid + half); px++) {
        const d = (px - mid) / half;
        // One tall billow off centre, with a lower one on either side
        const top = Math.max(
          Math.sqrt(Math.max(0, 1 - ((d - c.lean * 0.5) / 0.5) ** 2)),
          0.62 * Math.sqrt(Math.max(0, 1 - ((d + 0.5) / 0.5) ** 2)),
          0.5 * Math.sqrt(Math.max(0, 1 - ((d - 0.55) / 0.45) ** 2)),
        );
        for (let k = 0; k < top * c.tall * grown; k++) if (c.base - k >= 0) mask[(c.base - k) * cols + px] = 1;
      }
    });
    const deck = clamp((cover - 0.8) * 5) * shore * 0.3;
    if (deck)
      for (let px = 0; px < cols; px++) {
        const u = px - drift;
        const depth = deck * (0.8 + 0.25 * Math.sin(u * 0.21) + 0.2 * Math.sin(u * 0.083 + 2));
        for (let py = 0; py < depth; py++) mask[py * cols + px] = 1;
      }
  };

  /** One strike every eleven seconds or so, a single flash that fades. */
  const lightning = (t: number) => {
    const n = Math.floor(t / 11);
    const age = t - n * 11 - 1 - noise(n) * 8;
    if (age < 0 || age > 0.7) return null;
    const bolt: [number, number][] = [];
    let px = Math.round(cols * (0.55 + noise(n + 5) * 0.4));
    for (let py = Math.round(shore * 0.3); py < shore; py++) {
      px += Math.round((noise(n * 9 + py) - 0.5) * 3);
      if (px >= 0 && px < cols) bolt.push([px, py]);
    }
    return { glow: 1 - age / 0.7, bolt };
  };

  const sea = conditions(null);
  let lastT = NaN;
  let drift = 0;
  let roll = 0;
  let boatOut = true;

  return {
    draw(out, now, t, weather) {
      const dt = Math.min(0.1, Math.max(0, t - lastT)) || 0;
      lastT = t;
      const target = conditions(weather);
      const ease = dt ? 1 - Math.exp(-dt * 0.8) : 1;
      for (const key of Object.keys(sea) as (keyof typeof sea)[]) sea[key] += (target[key] - sea[key]) * ease;
      const { cloud, rain, snow, fog, wind, across: gust, rough } = sea;
      // Distances add up frame by frame, so a change of wind never makes anything jump
      const heading = Math.tanh(gust / 4);
      drift += dt * (heading * 0.2 + gust * 0.07);
      roll += dt * (0.9 + rough * 1.6) * (heading || 1);
      drawClouds(cloud, drift);
      const haze = clamp(Math.max(fog, rain * 0.7, snow * 0.8));
      const flash = weather?.thunder && dt ? lightning(t) : null;

      const { isDay, across, up, dark, phase } = sky(now);
      // Kept to one side of the tower: a disc half hidden by it is unreadable at this resolution
      const middle = tx + tower[0].length / 2;
      const clear = tower[0].length / 2 + radius + 1.5;
      const path = cols * (0.07 + across * 0.86);
      const cx = Math.abs(path - middle) < clear ? middle + (path < middle ? -clear : clear) : path;
      // Half sunk into the sea when it rises and sets
      const cy = shore - up * (shore - radius - 2);
      const lift = 1 - dark;

      for (let y = 0; y < rows; y++)
        for (let col = 0; col < cols; col++) {
          const i = y * cols + col;
          let v = 0;

          if (y >= shore) {
            // Sea: long swells, and the light broken into a path under its source
            const deep = (y - shore + 1) / (rows - shore);
            const swell = Math.sin(col * 0.34 - roll * (0.7 + deep * 0.6) + offset[y]) + Math.sin(col * 0.13 + t * 0.6 + y * 0.8);
            v = 0.1 + Math.max(0, swell - 0.8 + rough * 0.7) * (0.13 + lift * 0.12 + rough * 0.14);
            // Whitecaps
            if (rough > 0.4 && swell > 1.45 && noise(col * 0.7 + y * 5 + Math.floor(t * 3)) < rough - 0.3) v += 0.5;
            const off = Math.abs(col + 0.5 - cx) / (1.6 + deep * (3 + rough * 5));
            if (off < 1)
              v += (1 - off) * (0.45 + 0.55 * Math.sin(col * 1.7 + y * 2.3 + t * 3.1)) * (isDay ? 1 : 0.7) * (1 - 0.8 * Math.max(cloud ** 2, haze));
            // The tower's floodlight on the water
            const under = Math.abs(col - tx - tower[0].length / 2 + 0.5) / (tower[0].length / 2);
            if (under < 1) v += (1 - under) * dark * 0.4 * (0.5 + 0.5 * Math.sin(y * 2.6 - t * 2.2 + col));
          } else {
            const k = kind[i];
            // Olympus is the first thing to go when the air thickens
            if (k === HILL) v = (0.1 + lift * 0.1) * (1 - haze);
            else if (k === CITY) v = 0.13 + lift * 0.17;
            else if (k === PANE) {
              // Each household keeps its own hours, and a few change every minute
              const awake = noise(i + Math.floor(now / 60_000 + noise(i) * 9) * 0.37) < 0.62;
              v = awake ? 0.16 + dark * 0.6 : 0.1;
            } else if (k === STONE) v = 0.92;
            else if (k === OUTLINE) v = 0;
            else if (k === HOLE) v = 0.06 + dark * 0.12;
            else {
              const star = noise(i * 1.31);
              if (star > 0.965) v = dark * (0.25 + 0.55 * Math.abs(Math.sin(t * (0.4 + star) + i)));
              const d = Math.hypot(col + 0.5 - cx, y + 0.5 - cy);
              if (isDay) {
                if (d < radius) v = 1;
                else v = Math.max(v, 0.42 * Math.exp(-(d - radius) * 0.55) * (0.85 + 0.15 * Math.sin(t * 1.3 + d)));
              } else if (d < radius) {
                // Lit from the right while waxing, from the left while waning
                const reach = Math.sqrt(Math.max(0, radius ** 2 - (y + 0.5 - cy) ** 2));
                const edge = Math.cos(phase * Math.PI * 2) * reach;
                const dx = col + 0.5 - cx;
                v = (phase < 0.5 ? dx > edge : dx < -edge) ? 1 : 0.13;
              }
              if (mask[i]) {
                // Lit along the top, and thin enough for the sun or moon to show through
                const rim = y > 0 && !mask[i - cols];
                const body = (rim ? 0.3 + lift * 0.24 : 0.15 + lift * 0.11) * (1 - rain * 0.25);
                v = d < radius ? body + v * 0.3 : body;
              } else v *= 1 - haze * 0.75;
              if (flash) v += flash.glow * (mask[i] ? 0.4 : 0.12);
            }
            if (fog && k !== OUTLINE) {
              const bank = 0.17 + lift * 0.1 + 0.07 * Math.sin(col * 0.11 - drift * 0.5 + y * 0.9) + 0.05 * Math.sin(col * 0.23 + t * 0.2 - y * 0.6);
              v += (bank - v) * fog * (k === STONE ? 0.35 : 0.8);
            }
            // A rough sea climbs over the promenade
            const crest = rough * 2.6 * Math.max(0, Math.sin(col * 0.34 - roll) * 0.7 + Math.sin(col * 0.13 + t * 0.6) * 0.5);
            if (shore - y <= crest) v = 0.3 + rough * 0.45;
          }
          out[i] = clamp(v);
        }

      const set = (px: number, py: number, v: number) => {
        if (px >= 0 && px < cols && py >= 0 && py < rows) out[py * cols + px] = v;
      };
      const add = (px: number, py: number, v: number) => {
        if (px >= 0 && px < cols && py >= 0 && py < rows) out[py * cols + px] = Math.max(out[py * cols + px], v);
      };

      // The tower's flag: hangs in still air, streams out as the wind picks up
      const fly = clamp(wind / 35);
      const side = gust < 0 ? -1 : 1;
      const long = 1 + Math.round(fly * 3);
      for (let k = 1; k <= long; k++) {
        const wave = fly > 0.1 && k > 1 && Math.sin(t * (4 + fly * 8) - k * 1.4) > 0.3 ? 1 : 0;
        set(pole + side * k, ty + wave, 0.8);
        if (rows >= 28 || long === 1) set(pole + side * k, ty + 1 + wave, 0.8);
      }

      if (flash) for (const [px, py] of flash.bolt) if (kind[py * cols + px] !== STONE) add(px, py, flash.glow);

      // Small boats stay in when it is rough. Only decided out of sight
      const lane = (t * 1.6) % (cols + 24);
      if (lane < 5 || lane > cols + 17 || !dt) boatOut = rough < 0.7;
      const bx = Math.round(lane - 12);
      const bob = Math.sin(t * (1.4 + rough)) > 0.6 - rough * 0.4 ? 1 : 0;
      const by = shore + Math.max(1, Math.round((rows - shore) * 0.45)) + bob;
      const boat = [[2, -3, 0.7], [2, -2, 0.7], [1, -1, 0.8], [2, -1, 0.8], [3, -1, 0.8], [-1, 0, 0.95], [0, 0, 0.95], [1, 0, 0.95], [2, 0, 0.95], [3, 0, 0.95], [4, 0, 0.95], [5, 0, 0.95]];
      if (boatOut) for (const [dx, dy, v] of boat) set(bx + dx, by + dy, v);

      // Rain slants with the wind, and each drop marks the water where it lands
      const slant = Math.max(-0.9, Math.min(0.9, gust / 45));
      const drops = Math.round(cols * rain * 1.1);
      for (let n = 0; n < drops; n++) {
        const run = t * (0.95 + noise(n) * 0.35) + noise(n + 70) * 9;
        const turn = Math.floor(run);
        const land = shore + Math.floor(noise(n * 1.7 + turn * 3.3) * (rows - shore));
        const y = (run - turn) * (rows + 4);
        const x = noise(n * 2.3 + turn * 7.7) * (cols + rows) - rows / 2;
        if (y < land)
          for (let k = 0; k < 4; k++) add(Math.round(x + (y - k) * slant), Math.floor(y - k), (dt ? 1 : 0.6) - k * 0.14);
        else if (y < land + 3) for (const k of [-1, 1]) add(Math.round(x + land * slant) + k, land, 0.6);
      }

      const flakes = Math.round(cols * snow * 1.5);
      for (let n = 0; n < flakes; n++) {
        const run = t * (0.12 + noise(n) * 0.1) + noise(n + 70) * 9;
        const turn = Math.floor(run);
        const y = (run - turn) * (shore + 2);
        const x = noise(n * 2.3 + turn * 7.7) * (cols + rows) - rows / 2;
        add(Math.round(x + y * slant * 1.4 + Math.sin(t * 0.9 + n) * 1.2), Math.floor(y), 0.5 + noise(n + 30) * 0.4);
      }
    },
  };
}

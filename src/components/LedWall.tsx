import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { buildWaterfront, type Waterfront } from "@/glyph/waterfront";
import { athensTime, useNow } from "@/live/clock";
import { useResource } from "@/live/resource";
import { weather } from "@/live/weather";

const FRAME = 1000 / 40;
/** Precomputed colours, so thousands of LEDs do not each build a string every frame. */
const INK = Array.from({ length: 65 }, (_, i) => (i < 2 ? "rgb(255 255 255 / 0.085)" : `rgb(255 251 242 / ${(0.09 + (i / 64) * 0.91).toFixed(3)})`));

/**
 * A full-width wall of LEDs showing the Thessaloniki waterfront in the light and weather it
 * has right now. The pointer inverts the LEDs it passes over and a press sends a ring across the wall.
 */
const LedWall = () => {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReducedMotion();
  const { h, m } = athensTime(useNow());
  const outside = useResource(weather).data;

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    let cols = 0;
    let rows = 0;
    let cell = 0;
    let lit = new Float32Array(0);
    let heat = new Float32Array(0);
    let frame = new Float32Array(0);
    let view: Waterfront | null = null;
    let raf = 0;
    let last = 0;
    let rings: { x: number; y: number; t: number }[] = [];

    const paint = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      const t = now / 1000;
      // Held still for reduced motion; the sun and moon keep their place either way
      view?.draw(frame, Date.now(), reduced ? 4 : t, weather.get().data);
      rings = rings.filter((r) => t - r.t < 2.4);
      const k = reduced ? 1 : 1 - Math.exp(-dt * 13);
      const cool = Math.exp(-dt * 2.1);
      ctx.fillStyle = "#131214";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          let v = frame[i];
          for (const r of rings) {
            const d = Math.abs(Math.hypot(x - r.x, y - r.y) - (t - r.t) * 46);
            if (d < 2) v = Math.max(v, (1 - d / 2) * (1 - (t - r.t) / 2.4));
          }
          heat[i] *= cool;
          const h = heat[i];
          v = v * (1 - h) + (1 - v) * h;
          lit[i] += (v - lit[i]) * k;
          const l = lit[i];
          const s = cell * (0.42 + l * 0.34);
          ctx.fillStyle = INK[Math.max(0, Math.min(64, Math.round(l * 64)))];
          ctx.fillRect((x + 0.5) * cell - s / 2, (y + 0.5) * cell - s / 2, s, s);
        }
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last >= FRAME) paint(now);
    };

    const size = () => {
      const dpr = Math.min(window.devicePixelRatio, 2);
      const w = canvas.clientWidth;
      if (!w) return;
      rows = w < 768 ? 22 : 30;
      const h = canvas.clientHeight;
      cell = (h / rows) * dpr;
      cols = Math.ceil((w * dpr) / cell);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      lit = new Float32Array(cols * rows);
      heat = new Float32Array(cols * rows);
      frame = new Float32Array(cols * rows);
      view = buildWaterfront(cols, rows);
      paint(performance.now());
    };
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    const slow = reduced ? window.setInterval(() => paint(performance.now()), 30_000) : 0;
    const unwatch = weather.subscribe(() => reduced && paint(performance.now()));

    const seen = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      if (e.isIntersecting && !reduced) raf = requestAnimationFrame(loop);
    });
    seen.observe(canvas);

    const at = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return [((e.clientX - r.left) / r.width) * cols, ((e.clientY - r.top) / r.height) * rows] as const;
    };
    const move = (e: PointerEvent) => {
      if (reduced) return;
      const [cx, cy] = at(e);
      const R = 4.2;
      for (let y = Math.max(0, Math.floor(cy - R)); y < Math.min(rows, cy + R); y++)
        for (let x = Math.max(0, Math.floor(cx - R)); x < Math.min(cols, cx + R); x++) {
          const d = Math.hypot(x + 0.5 - cx, y + 0.5 - cy) / R;
          if (d < 1) heat[y * cols + x] = Math.max(heat[y * cols + x], Math.min(1, (1 - d) * 2.2));
        }
    };
    const down = (e: PointerEvent) => {
      if (reduced) return;
      const [x, y] = at(e);
      rings.push({ x, y, t: performance.now() / 1000 });
    };
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerdown", down);

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(slow);
      unwatch();
      ro.disconnect();
      seen.disconnect();
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerdown", down);
    };
  }, [reduced]);

  return (
    <canvas
      ref={ref}
      role="img"
      aria-label={`The Thessaloniki waterfront and White Tower at ${h}:${m}${outside ? `, ${outside.text}` : ""}`}
      className="block h-[clamp(13rem,30vw,27rem)] w-full"
    />
  );
};

export default LedWall;

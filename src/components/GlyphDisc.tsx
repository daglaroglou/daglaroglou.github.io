import { useEffect, useRef } from "react";
import { GlyphPanel, GRID, LED_ORDER, type Draw } from "@/glyph/screen";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";

const FRAME = 1000 / 30;

interface GlyphDiscProps {
  draw: Draw;
  /** What the matrix shows, for screen readers. Omit when nearby text already says it. */
  label?: string;
  className?: string;
}

/**
 * A Glyph Matrix on the page. Boots when it first scrolls into view, sleeps when
 * off-screen, and ripples under the pointer.
 */
const GlyphDisc = ({ draw, label, className }: GlyphDiscProps) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(draw);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    latest.current = draw;
  }, [draw]);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const panel = new GlyphPanel();
    panel.power = reduced ? 1 : 0;
    let raf = 0;
    let last = 0;
    let size = 0;

    const paint = (now: number) => {
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0.03;
      last = now;
      if (panel.power < 1) panel.power = Math.min(1, panel.power + dt / 0.9);
      panel.step((b, t) => latest.current(b, t), reduced ? 2 : now / 1000, reduced ? 1 : dt);
      ctx.clearRect(0, 0, size, size);
      const pad = size * 0.055;
      const cell = (size - pad * 2) / GRID;
      for (const i of LED_ORDER) {
        const v = panel.lit[i];
        const x = pad + ((i % GRID) + 0.5) * cell;
        const y = pad + (((i / GRID) | 0) + 0.5) * cell;
        const s = cell * (0.5 + v * 0.3);
        ctx.fillStyle = v > 0.02 ? `rgb(255 251 242 / ${0.13 + v * 0.87})` : "rgb(255 255 255 / 0.11)";
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
      }
    };

    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      if (now - last >= FRAME) paint(now);
    };

    const resize = new ResizeObserver(() => {
      const dpr = Math.min(window.devicePixelRatio, 2);
      size = Math.round(canvas.clientWidth * dpr);
      if (!size) return;
      canvas.width = canvas.height = size;
      paint(performance.now());
    });
    resize.observe(canvas);

    let slow = 0;
    const view = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf);
      window.clearInterval(slow);
      if (!e.isIntersecting) return;
      if (reduced) slow = window.setInterval(() => paint(performance.now()), 1000);
      else raf = requestAnimationFrame(loop);
    });
    view.observe(canvas);

    let lastRipple = 0;
    const touch = (e: PointerEvent) => {
      const now = performance.now();
      if (reduced || now - lastRipple < 260) return;
      lastRipple = now;
      const r = canvas.getBoundingClientRect();
      panel.ripple(((e.clientX - r.left) / r.width) * GRID, ((e.clientY - r.top) / r.height) * GRID, now / 1000);
    };
    canvas.addEventListener("pointermove", touch);
    canvas.addEventListener("pointerdown", touch);

    return () => {
      cancelAnimationFrame(raf);
      window.clearInterval(slow);
      resize.disconnect();
      view.disconnect();
      canvas.removeEventListener("pointermove", touch);
      canvas.removeEventListener("pointerdown", touch);
    };
  }, [reduced]);

  return (
    <canvas
      ref={ref}
      className={cn("led-disc w-full", className)}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    />
  );
};

export default GlyphDisc;

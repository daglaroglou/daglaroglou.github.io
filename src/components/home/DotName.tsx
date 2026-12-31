import { useEffect, useRef } from "react";
import { opening } from "@/lib/opening";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";

const NAME = "daglaroglou";
const REST = 700;
const DARK = 100;

/** The username in dots. Dots swell near the pointer and power up on load. */
const DotName = () => {
  const ref = useRef<HTMLHeadingElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const el = ref.current;
    if (!el || reduced) return;
    const letters = Array.from(el.querySelectorAll<HTMLElement>("[data-l]"));
    const weight = letters.map(() => DARK);
    let born = Infinity;
    let mouse: { x: number; y: number } | null = null;
    let raf = 0;
    let centers: { x: number; y: number }[] = [];
    let settled = false;

    const measure = () => {
      centers = letters.map((l) => {
        const r = l.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
      });
    };
    const tick = (now: number) => {
      const size = el.getBoundingClientRect().height;
      let moving = false;
      letters.forEach((l, i) => {
        const lit = now - born > 350 + i * 70;
        let goal = lit ? REST : 100;
        if (mouse && lit && centers[i]) {
          const d = Math.hypot(mouse.x - centers[i].x, mouse.y - centers[i].y) / (size * 1.5);
          goal = d < 1 ? REST + (900 - REST) * (1 - d) : REST - 250 * Math.max(0, 1 - (d - 1) / 1.5);
        }
        const next = weight[i] + (goal - weight[i]) * 0.14;
        if (Math.abs(next - weight[i]) > 0.4 || !lit) moving = true;
        weight[i] = next;
        l.style.fontWeight = String(Math.round(next));
      });
      settled = !moving;
      raf = settled ? 0 : requestAnimationFrame(tick);
    };
    const wake = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      measure();
      mouse = { x: e.clientX, y: e.clientY };
      wake();
    };
    const leave = () => {
      mouse = null;
      wake();
    };
    // Hold the dots down until the opening shot lets the page in
    letters.forEach((l) => (l.style.fontWeight = String(DARK)));
    const cancel = opening.onRelease(() => {
      born = performance.now();
      wake();
    });
    const area = el.closest("section") ?? el;
    area.addEventListener("pointermove", move as EventListener, { passive: true });
    area.addEventListener("pointerleave", leave);
    return () => {
      cancel();
      cancelAnimationFrame(raf);
      area.removeEventListener("pointermove", move as EventListener);
      area.removeEventListener("pointerleave", leave);
    };
  }, [reduced]);

  return (
    <h1
      ref={ref}
      aria-label={NAME}
      className="dots -ml-[0.04em] w-max text-[clamp(2.9rem,15.4vw,5.5rem)] leading-[0.95] tracking-[-0.05em] md:text-[clamp(4rem,8.4vw,10rem)]"
      style={{ fontWeight: REST }}
    >
      {NAME.split("").map((c, i) => (
        <span key={i} data-l aria-hidden>
          {c}
        </span>
      ))}
    </h1>
  );
};

export default DotName;

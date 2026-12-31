import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { gsap, useGSAP } from "@/lib/scroll";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { cn } from "@/lib/utils";

/**
 * The phone's back cover as a layout: a rounded frame holding a three-column grid of
 * square-cut panels. Scrolling into view presses the panels home, one after another.
 */
export const Chassis = ({ children, className }: { children: ReactNode; className?: string }) => {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = usePrefersReducedMotion();

  useGSAP(
    () => {
      if (reduced || !ref.current) return;
      gsap.from(ref.current.querySelectorAll(":scope > .panels > .panel"), {
        scale: 1.14,
        opacity: 0,
        ease: "power2.out",
        stagger: 0.12,
        scrollTrigger: { trigger: ref.current, start: "top 96%", end: "top 38%", scrub: 0.5 },
      });
    },
    { scope: ref, dependencies: [reduced], revertOnUpdate: true },
  );

  // Look through the cover: the board under the panels shows around the pointer
  useEffect(() => {
    const el = ref.current;
    if (!el || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    const at = { x: 0, y: 0 };
    const goal = { x: 0, y: 0 };
    let raf = 0;
    const paint = () => {
      at.x += (goal.x - at.x) * 0.2;
      at.y += (goal.y - at.y) * 0.2;
      const base = el.getBoundingClientRect();
      const rects = Array.from(el.querySelectorAll<HTMLElement>(":scope > .panels > .panel"), (p) => [p, p.getBoundingClientRect()] as const);
      for (const [p, r] of rects) {
        p.style.setProperty("--mx", `${at.x - r.left}px`);
        p.style.setProperty("--my", `${at.y - r.top}px`);
        // One board runs behind every panel
        p.style.setProperty("--bx", `${base.left - r.left}px`);
        p.style.setProperty("--by", `${base.top - r.top}px`);
      }
      raf = Math.hypot(goal.x - at.x, goal.y - at.y) > 0.5 ? requestAnimationFrame(paint) : 0;
    };
    const move = (e: PointerEvent) => {
      goal.x = e.clientX;
      goal.y = e.clientY;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const enter = (e: PointerEvent) => {
      at.x = goal.x = e.clientX;
      at.y = goal.y = e.clientY;
      paint();
      el.classList.add("lit-inside");
    };
    const leave = () => el.classList.remove("lit-inside");
    el.addEventListener("pointerenter", enter);
    el.addEventListener("pointermove", move, { passive: true });
    el.addEventListener("pointerleave", leave);
    return () => {
      cancelAnimationFrame(raf);
      el.removeEventListener("pointerenter", enter);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, []);

  return (
    <div ref={ref} className={cn("chassis", className)}>
      <div className="panels">{children}</div>
    </div>
  );
};

export type Tone = 1 | 2 | 3 | 4 | 5 | 6;

export const Panel = ({
  tone = 1,
  className,
  children,
  as: Tag = "div",
  screws,
}: {
  tone?: Tone;
  className?: string;
  children: ReactNode;
  as?: "div" | "article" | "li";
  /** Corners that are screwed down. */
  screws?: ("tl" | "tr" | "bl" | "br")[];
}) => (
  <Tag className={cn("panel", className)} style={{ "--tone": `var(--p${tone})` } as CSSProperties}>
    {screws?.map((c) => (
      <span
        key={c}
        aria-hidden
        className={cn("screw", c[0] === "t" ? "top-4" : "bottom-4", c[1] === "l" ? "left-4" : "right-4")}
      />
    ))}
    {children}
  </Tag>
);

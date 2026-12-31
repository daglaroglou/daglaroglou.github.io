import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { showMotes } from "@/glyph/motes";

/**
 * Specks of light drifting behind the content. `base` sits behind the whole page; a section
 * with its own background needs one of its own, and `relative isolate` to hold it.
 */
const Motes = ({ base = false }: { base?: boolean }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => (ref.current ? showMotes(ref.current, base, reduced) : undefined), [base, reduced]);

  const canvas = <canvas ref={ref} className="block h-lvh w-full text-foreground" />;
  return base ? (
    <div aria-hidden className="motes pointer-events-none fixed inset-x-0 top-0 -z-10">
      {canvas}
    </div>
  ) : (
    <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
      <div className="sticky top-0">{canvas}</div>
    </div>
  );
};

export default Motes;

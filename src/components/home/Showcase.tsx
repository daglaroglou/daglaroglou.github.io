import { useEffect, useRef, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import GlyphDisc from "@/components/GlyphDisc";
import Headline from "@/components/Headline";
import projects from "@/data/portfolio-websites.json";
import { PROJECT_GLYPHS } from "@/glyph/icons";
import { drawMorph } from "@/glyph/morph";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { gsap, ScrollTrigger, scrollToTarget, useGSAP } from "@/lib/scroll";
import { cn } from "@/lib/utils";
import { ProjectGlyph } from "./ProjectGlyph";

const COUNT = projects.length;

/** Written by scrolling, read by the matrix's frame loop. Only one showcase exists, so not React state. */
const place = { at: 0 };
const draw = drawMorph(
  projects.map((p) => PROJECT_GLYPHS[p.id] ?? PROJECT_GLYPHS.rigtree),
  () => place.at,
);

const Visit = ({ url, title }: { url: string; title: string }) => (
  <a href={url} target="_blank" rel="noopener noreferrer" className="btn btn-solid">
    Visit {title.replace(/\.$/, "")}
    <ArrowUpRight className="size-5" strokeWidth={1.75} aria-hidden />
  </a>
);

/** One oversized matrix stays put while its LEDs rearrange into each project's glyph. */
const Pinned = () => {
  const ref = useRef<HTMLDivElement>(null);
  const disc = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  useGSAP(
    () => {
      ScrollTrigger.create({
        trigger: ref.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: ({ progress }) => {
          place.at = Math.min(COUNT - 1, Math.max(0, progress * COUNT - 0.5));
          setActive(Math.round(place.at));
        },
      });
    },
    { scope: ref },
  );

  // The glass leans toward the pointer and its highlight slides the other way
  useEffect(() => {
    const area = ref.current;
    const el = disc.current;
    if (!area || !el || !matchMedia("(hover: hover)").matches) return;
    const opts = { duration: 0.9, ease: "power3.out" };
    const rx = gsap.quickTo(el, "rotationX", opts);
    const ry = gsap.quickTo(el, "rotationY", opts);
    const gx = gsap.quickTo(el, "--gx", opts);
    const gy = gsap.quickTo(el, "--gy", opts);
    const move = (e: PointerEvent) => {
      const x = e.clientX / window.innerWidth - 0.5;
      const y = e.clientY / window.innerHeight - 0.5;
      rx(-y * 16);
      ry(x * 18);
      gx(32 - x * 50);
      gy(22 - y * 40);
    };
    area.addEventListener("pointermove", move, { passive: true });
    return () => area.removeEventListener("pointermove", move);
  }, []);

  const goTo = (i: number) => {
    const el = ref.current;
    if (!el || i === active) return;
    const run = el.offsetHeight - window.innerHeight;
    scrollToTarget(el.getBoundingClientRect().top + window.scrollY + ((i + 0.5) / COUNT) * run);
  };

  return (
    <div ref={ref} style={{ height: `${COUNT * 100 + 40}svh` }}>
      <div className="sticky top-0 grid h-svh content-center gap-y-8 md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:gap-x-[4vw]">
        <h2 className="slab slab-md absolute top-[5.5rem] text-muted-foreground max-md:sr-only md:top-[13svh]">
          Websites
        </h2>
        <div className="order-2 grid md:order-1">
          {projects.map((p, i) => {
            const on = i === active;
            return (
              <article
                key={p.id}
                onFocus={() => goTo(i)}
                className={cn(
                  "col-start-1 row-start-1 transition-opacity duration-200",
                  on ? "opacity-100 delay-100" : "pointer-events-none opacity-0",
                )}
              >
                {/* Remounting relights the letters each time a project comes round */}
                <Headline key={on ? "on" : "off"} as="h3" className="slab-2xl">
                  {p.title}
                </Headline>
                <p className="mt-5 max-w-[40ch] text-lg text-muted-foreground md:mt-8 md:text-xl">{p.description}</p>
                <p className="mt-7 md:mt-10">
                  <Visit url={p.url} title={p.title} />
                </p>
              </article>
            );
          })}
        </div>
        <div className="order-1 md:order-2" style={{ perspective: "1400px" }}>
          <div ref={disc} className="glass-disc w-[min(74vw,38svh)] md:w-[min(82svh,47vw)]">
            <GlyphDisc draw={draw} />
          </div>
        </div>
      </div>
    </div>
  );
};

const Showcase = () => {
  const reduced = usePrefersReducedMotion();
  if (!reduced) return <Pinned />;
  return (
    <>
      <h2 className="slab slab-lg">Websites</h2>
      <ul className="mt-10 grid gap-x-[6vw] gap-y-14 md:grid-cols-3">
        {projects.map((p) => (
          <li key={p.id}>
            <ProjectGlyph id={p.id} className="max-md:max-w-56" />
            <h3 className="slab slab-md mt-7">{p.title}</h3>
            <p className="mb-6 mt-2.5 max-w-[38ch] text-muted-foreground">{p.description}</p>
            <Visit url={p.url} title={p.title} />
          </li>
        ))}
      </ul>
    </>
  );
};

export default Showcase;

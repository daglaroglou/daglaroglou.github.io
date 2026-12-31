import Headline from "@/components/Headline";
import { useRef } from "react";
import { Chassis, Panel } from "@/components/Chassis";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { gsap, ScrollTrigger, useGSAP } from "@/lib/scroll";

const EVENTS = [
  { year: "2021", title: "Joined Magnimont", text: "Started out as a software developer." },
  { year: "2023", title: "Finished high school", text: "Efkleidis Vocational High School." },
  { year: "2024", title: "Started at the University of Macedonia", text: "Applied Informatics department." },
  { year: "2026", title: "Shipped a first client project", text: "An online shop for a local narghile business in Greece." },
];

const STACK = [
  {
    name: "Back end",
    items: [["Python", 80], ["C#", 65], ["Java", 55], ["C", 40]],
  },
  {
    name: "Front end",
    items: [["HTML and CSS", 95], ["GTK", 70], ["Qt", 50], [".NET MAUI", 20]],
  },
] as const;

const DOTS = 20;

/** The timeline is a ribbon trace: it draws with the scroll, and the red light rides its end. */
const Trace = () => {
  const ref = useRef<HTMLOListElement>(null);
  const reduced = usePrefersReducedMotion();

  useGSAP(
    () => {
      if (reduced) return;
      const st = { trigger: ref.current, start: "top 72%", end: "bottom 58%", scrub: 0.4 };
      gsap.fromTo("[data-trace]", { scaleY: 0 }, { scaleY: 1, ease: "none", scrollTrigger: st });
      gsap.fromTo("[data-head]", { top: "0%" }, { top: "100%", ease: "none", scrollTrigger: st });
      // A class, not a colour tween: GSAP cannot parse theme variables inside hsl()
      gsap.utils.toArray<HTMLElement>("[data-pad]").forEach((pad) =>
        ScrollTrigger.create({
          trigger: pad,
          start: "top 66%",
          end: "max",
          onToggle: (self) => pad.classList.toggle("is-ahead", !self.isActive),
          onRefresh: (self) => pad.classList.toggle("is-ahead", !self.isActive),
        }),
      );
    },
    { scope: ref, dependencies: [reduced], revertOnUpdate: true },
  );

  return (
    <ol ref={ref} className="relative mt-10 pb-4">
      <span aria-hidden className="absolute bottom-0 left-[9px] top-2 w-[4px] rounded-full bg-[hsl(var(--foreground)/0.14)]" />
      <span
        aria-hidden
        data-trace
        className="absolute bottom-0 left-[9px] top-2 w-[4px] origin-top rounded-full bg-[hsl(var(--foreground)/0.75)]"
      />
      <span aria-hidden className="absolute bottom-0 left-0 top-2 w-[22px]">
        <span data-head className="absolute left-[4px] top-full size-[14px] -translate-y-1/2 bg-[hsl(var(--signal))]" />
      </span>
      {EVENTS.map((e) => (
        <li key={e.year} className="grid grid-cols-[22px_1fr] gap-x-6 pb-12 last:pb-6 sm:grid-cols-[22px_5rem_1fr] sm:gap-x-8">
          <span
            aria-hidden
            data-pad
            className="mt-1.5 size-[22px] rounded-full border-[5px] border-[var(--key)] bg-foreground transition-colors duration-150 [&.is-ahead]:bg-[var(--key)] shadow-[0_0_0_1.5px_hsl(var(--foreground)/0.7)]"
          />
          <time className="dots self-start text-2xl leading-9">{e.year}</time>
          <div className="max-sm:col-start-2">
            <h3 className="slab slab-md">{e.title}</h3>
            <p className="mt-1.5 text-muted-foreground">{e.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
};

const Story = () => (
  <section id="story" className="py-24 md:py-36">
    <div className="shell">
      <Chassis>
        <Panel tone={2} className="min-h-[22rem] overflow-hidden !p-0 md:row-span-2">
          <img
            src="/portrait.webp"
            alt="Christos in a black hoodie, looking out over Thessaloniki"
            width={960}
            height={960}
            loading="lazy"
            className="absolute inset-0 size-full object-cover object-[62%_50%]"
          />
        </Panel>
        <Panel tone={4} screws={["tr"]} className="md:col-span-2">
          <Headline className="slab-lg">So far</Headline>
          <Trace />
        </Panel>
        {STACK.map((group, gi) => (
          <Panel key={group.name} tone={gi ? 3 : 6}>
            <h2 className="slab slab-md">{group.name}</h2>
            <ul className="mt-6 space-y-5">
              {group.items.map(([name, level]) => (
                <li key={name}>
                  <div className="flex justify-between">
                    <span>{name}</span>
                    <span className="tabular-nums text-muted-foreground">{level}%</span>
                  </div>
                  <div className="mt-2 flex justify-between" aria-hidden>
                    {Array.from({ length: DOTS }, (_, i) => (
                      <span
                        key={i}
                        className={
                          i < Math.round((level / 100) * DOTS)
                            ? "size-[max(6px,3.1%)] aspect-square rounded-full bg-foreground"
                            : "size-[max(6px,3.1%)] aspect-square rounded-full bg-foreground/15"
                        }
                      />
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        ))}
      </Chassis>
    </div>
  </section>
);

export default Story;

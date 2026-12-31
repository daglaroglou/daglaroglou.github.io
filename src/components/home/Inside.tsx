import { useEffect, useRef, useState, type ReactNode } from "react";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { codingTime } from "@/live/feeds";
import { useResource } from "@/live/resource";
import { ScrollTrigger, useGSAP } from "@/lib/scroll";
import { cn } from "@/lib/utils";
import { BEATS, beatToProgress, teardown, TEARDOWN_VH } from "./inside-state";

const BORN = Date.UTC(2005, 4, 27);

function age(now: number) {
  const d = new Date(now);
  let years = d.getUTCFullYear() - 2005;
  if (now < Date.UTC(2005 + years, 4, 27)) years -= 1;
  const from = Date.UTC(2005 + years, 4, 27);
  const to = Date.UTC(2006 + years, 4, 27);
  return years + (now - from) / (to - from);
}

/** Age to nine decimals, written straight to the DOM each frame. */
const LiveAge = ({ running }: { running: boolean }) => {
  const ref = useRef<HTMLTimeElement>(null);
  useEffect(() => {
    let raf = 0;
    const tick = () => {
      if (ref.current) ref.current.textContent = age(Date.now()).toFixed(9);
      if (running) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [running]);
  return (
    <time ref={ref} dateTime={new Date(BORN).toISOString().slice(0, 10)} className="tabular-nums" />
  );
};

const Inside = () => {
  const ref = useRef<HTMLElement>(null);
  const [step, setStep] = useState(-1);
  const reduced = usePrefersReducedMotion();
  const { data: coded } = useResource(codingTime);

  const steps: { part: string; title: string; body: ReactNode }[] = [
    {
      part: "Cameras",
      title: "Focused on dev tools",
      body: "Platform engineering and tooling for other developers. Custom Android kernels when I want to see how far down things go.",
    },
    {
      part: "Wireless coil",
      title: "Works without wires",
      body: (
        <>
          Remote-first and async-friendly, and open to selective freelance work.{" "}
          <a className="link" href="mailto:contact@dag.is-a.dev">
            Send me an email
          </a>
          .
        </>
      ),
    },
    {
      part: "Battery",
      title: "Four years in, still charged",
      body: (
        <>
          I am <LiveAge running={!reduced && step === 2} /> years old with 4+ years of experience
          {coded ? <> and {coded} logged in the editor</> : null}.
        </>
      ),
    },
    {
      part: "Main board",
      title: "Studying how it all connects",
      body: "Applied Informatics at the University of Macedonia in Thessaloniki, Greece. I work in Greek and English.",
    },
  ];

  useGSAP(
    () => {
      if (reduced) return;
      const starts = BEATS.steps.map((b) => beatToProgress(b));
      const end = beatToProgress(BEATS.close);
      ScrollTrigger.create({
        trigger: ref.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: ({ progress }) => {
          const next = progress >= end ? 4 : starts.filter((s) => progress >= s).length - 1;
          teardown.step = next === 4 ? -1 : next;
          setStep(next);
        },
      });
      return () => {
        teardown.step = -1;
      };
    },
    { dependencies: [reduced] },
  );

  if (reduced) {
    return (
      <section id="inside" className="shell py-24">
        <h2 className="slab slab-xl">What’s inside</h2>
        <dl className="mt-12 grid gap-x-12 gap-y-10 md:grid-cols-2">
          {steps.map((s) => (
            <div key={s.part}>
              <dt className="slab slab-md">{s.title}</dt>
              <dd className="mt-3 max-w-[46ch] text-muted-foreground">{s.body}</dd>
            </div>
          ))}
        </dl>
      </section>
    );
  }

  return (
    <section id="inside" ref={ref} className="relative" style={{ height: `${TEARDOWN_VH}svh` }}>
      <div className="sticky top-0 h-svh overflow-clip">
        <svg id="leader" className="pointer-events-none absolute inset-0 size-full opacity-0" aria-hidden>
          <polyline fill="none" stroke="hsl(var(--foreground))" strokeWidth="1.5" strokeLinejoin="round" />
          <rect width="12" height="12" fill="hsl(var(--signal))" />
        </svg>
        <div className="shell relative h-full">
          <h2
            className={cn(
              "slab slab-xl absolute bottom-[12svh] max-w-[8ch] transition-opacity duration-300 md:bottom-auto md:top-[36svh]",
              step === -1 ? "opacity-100" : "opacity-0",
            )}
          >
            What’s inside
          </h2>
          {steps.map((s, i) => (
            <div
              key={s.part}
              data-step={i}
              inert={step !== i}
              className={cn(
                "absolute bottom-[7svh] w-full max-w-[27rem] transition-opacity duration-200 md:bottom-auto md:top-[36svh]",
                step === i ? "opacity-100 delay-150" : "opacity-0",
              )}
            >
              <p data-lead className="mb-4 w-max text-[0.95rem] font-medium md:mb-5">
                {s.part}
              </p>
              <h3 className="slab slab-lg">{s.title}</h3>
              <p className="mt-4 text-[1.0625rem] text-muted-foreground md:mt-5 md:text-lg">{s.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Inside;

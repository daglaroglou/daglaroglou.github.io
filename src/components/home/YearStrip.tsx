import { useEffect, useMemo, useRef, useState } from "react";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { contributions, type ContributionDay } from "@/live/feeds";
import { useResource } from "@/live/resource";
import { ScrollTrigger, useGSAP } from "@/lib/scroll";

const dayName = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const monthName = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });

function layout(days: ContributionDay[]) {
  if (!days.length) return { cells: [], weeks: 0, months: [] };
  const pad = new Date(`${days[0].date}T12:00:00Z`).getUTCDay();
  const cells = days.map((d, i) => ({ ...d, col: Math.floor((i + pad) / 7), row: (i + pad) % 7 }));
  const months: { col: number; name: string }[] = [];
  for (const c of cells) {
    if (!c.date.endsWith("-01")) continue;
    months.push({ col: c.col, name: monthName.format(new Date(`${c.date}T12:00:00Z`)) });
  }
  return { cells, weeks: cells[cells.length - 1].col + 1, months };
}

/** The last year as a strip of LEDs that scrolling switches on, week by week. */
const YearStrip = () => {
  const { data, status } = useResource(contributions);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reach = useRef(0);
  const hover = useRef(-1);
  const paint = useRef(() => {});
  const counter = useRef<HTMLSpanElement>(null);
  const [tip, setTip] = useState<{ x: number; text: string } | null>(null);
  const reduced = usePrefersReducedMotion();
  const total = data?.total.lastYear ?? 0;
  const { cells, weeks, months } = useMemo(() => layout(data?.contributions ?? []), [data]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || !weeks) return;
    const draw = () => {
      // The number climbs with the weeks being lit
      if (counter.current) {
        const k = reduced ? 1 : Math.min(1, reach.current * 1.08);
        counter.current.textContent = Math.round(total * k).toLocaleString("en");
      }
      const dpr = Math.min(window.devicePixelRatio, 2);
      const w = canvas.clientWidth * dpr;
      const cell = w / weeks;
      if (canvas.width !== Math.round(w)) {
        canvas.width = Math.round(w);
        canvas.height = Math.round(cell * 7);
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      const front = (reduced ? 1 : reach.current) * (weeks + 6);
      cells.forEach((c, i) => {
        const behind = front - c.col;
        const level = c.level / 4;
        // The leading edge flares before each week settles to its own brightness
        const v = behind <= 0 ? 0 : behind < 5 ? Math.max(level, 1 - behind / 5) : level;
        const s = cell * (0.46 + v * 0.36);
        ctx.fillStyle = i === hover.current ? "#ff4338" : v > 0.02 ? `rgb(255 251 242 / ${0.14 + v * 0.86})` : "rgb(255 255 255 / 0.1)";
        ctx.fillRect((c.col + 0.5) * cell - s / 2, (c.row + 0.5) * cell - s / 2, s, s);
      });
    };
    paint.current = draw;
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [cells, weeks, reduced, total]);

  useGSAP(
    () => {
      if (reduced || !weeks) return;
      ScrollTrigger.create({
        trigger: canvasRef.current,
        start: "top 92%",
        end: "bottom 45%",
        scrub: true,
        onUpdate: (self) => {
          reach.current = self.progress;
          paint.current();
        },
        onRefresh: (self) => {
          reach.current = self.progress;
          paint.current();
        },
      });
    },
    { dependencies: [weeks, reduced], revertOnUpdate: true },
  );

  if (status === "error" && !data)
    return (
      <p className="text-muted-foreground">
        GitHub’s contribution graph did not load.{" "}
        <a className="link text-foreground" href="https://github.com/daglaroglou" target="_blank" rel="noopener noreferrer">
          See it on my profile
        </a>
        .
      </p>
    );

  return (
    <figure>
      <figcaption className="slab slab-2xl max-w-[16ch] tabular-nums">
        {!data ? (
          "Counting contributions"
        ) : (
          <>
            <span className="sr-only">{total.toLocaleString("en")}</span>
            <span ref={counter} aria-hidden /> contributions in a year
          </>
        )}
      </figcaption>
      <div className="mt-10 overflow-x-auto md:mt-14" style={{ scrollbarWidth: "none" }}>
        <div className="relative min-w-[680px]">
          <canvas
            ref={canvasRef}
            className="block w-full"
            style={{ aspectRatio: weeks ? `${weeks} / 7` : "53 / 7" }}
            aria-hidden
            onPointerMove={(e) => {
              if (!weeks) return;
              const r = e.currentTarget.getBoundingClientRect();
              const col = Math.floor(((e.clientX - r.left) / r.width) * weeks);
              const row = Math.floor(((e.clientY - r.top) / r.height) * 7);
              const i = cells.findIndex((c) => c.col === col && c.row === row);
              if (i === hover.current) return;
              hover.current = i;
              paint.current();
              const c = cells[i];
              setTip(
                c
                  ? {
                      x: ((col + 0.5) / weeks) * 100,
                      text: `${c.count} on ${dayName.format(new Date(`${c.date}T12:00:00Z`))}`,
                    }
                  : null,
              );
            }}
            onPointerLeave={() => {
              hover.current = -1;
              setTip(null);
              paint.current();
            }}
          />
          <div className="relative mt-3 h-6 text-sm text-muted-foreground" aria-hidden>
            {tip ? (
              <span
                className="absolute w-max whitespace-nowrap text-foreground"
                style={{ left: `${tip.x}%`, translate: tip.x > 80 ? "-100%" : tip.x < 10 ? "0" : "-50%" }}
              >
                {tip.text}
              </span>
            ) : (
              months.map((m) => (
                <span key={`${m.col}${m.name}`} className="absolute" style={{ left: `${(m.col / weeks) * 100}%` }}>
                  {m.name}
                </span>
              ))
            )}
          </div>
        </div>
      </div>
    </figure>
  );
};

export default YearStrip;

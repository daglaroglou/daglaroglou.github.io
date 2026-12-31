import Headline from "@/components/Headline";
import { useEffect, useMemo, useRef, useState } from "react";
import { Chassis, Panel } from "@/components/Chassis";
import GlyphDisc from "@/components/GlyphDisc";
import grades from "@/data/grades.json";
import { LED_ORDER, type Draw } from "@/glyph/screen";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { ScrollTrigger, useGSAP } from "@/lib/scroll";

interface Course {
  courseCode: string;
  courseName: string;
  grade: number | string;
  ects: number;
  passed: boolean;
}

const DEGREE_ECTS = 240;
const semesters = grades.years.flatMap((y) =>
  y.semesters.map((s) => ({ year: y.year, name: s.semester, courses: s.courses as Course[] })),
);
const courses = semesters.flatMap((s, si) => s.courses.map((c) => ({ ...c, semester: s.name, si })));
const passed = courses.filter((c) => c.passed).length;
const ECTS_SHARE = grades.overallECTS / DEGREE_ECTS;

const value = (c: Course) => (typeof c.grade === "number" ? c.grade : 0);

function average(list: Course[]) {
  const done = list.filter((c) => value(c) > 0);
  const ects = done.reduce((n, c) => n + c.ects, 0);
  return ects ? (done.reduce((n, c) => n + value(c) * c.ects, 0) / ects).toFixed(2) : null;
}

/** The matrix fills from the bottom, one LED per half credit or so. */
const drawCredits: Draw = (s, t) => {
  const lit = Math.round(LED_ORDER.length * ECTS_SHARE);
  for (let i = 0; i < lit; i++) s.px[LED_ORDER[LED_ORDER.length - 1 - i]] = 0.95;
  const edge = LED_ORDER[LED_ORDER.length - 1 - lit];
  if (edge !== undefined) s.px[edge] = 0.5 + 0.5 * Math.sin(t * 4);
};

/** Every course as a column of ten LEDs, lit up to its grade. */
const GradeColumns = ({ active, onPick }: { active: number; onPick: (i: number) => void }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const reach = useRef(0);
  const paint = useRef(() => {});
  const reduced = usePrefersReducedMotion();
  // A gap column separates semesters
  const cols = useMemo(() => courses.map((c, i) => i + c.si), []);
  const span = cols[cols.length - 1] + 1;

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio, 2);
      const css = getComputedStyle(canvas);
      const fg = css.getPropertyValue("--foreground").trim();
      const red = css.getPropertyValue("--signal").trim();
      canvas.width = Math.round(canvas.clientWidth * dpr);
      canvas.height = Math.round(canvas.clientHeight * dpr);
      const cw = canvas.width / span;
      const ch = canvas.height / 10;
      const r = Math.min(cw, ch) * 0.36;
      courses.forEach((c, i) => {
        const grown = (reduced ? 1 : reach.current) * 16 - (i / courses.length) * 6;
        for (let y = 0; y < 10; y++) {
          const on = Math.min(value(c) - y, grown - y);
          ctx.beginPath();
          ctx.arc((cols[i] + 0.5) * cw, canvas.height - (y + 0.5) * ch, r, 0, Math.PI * 2);
          ctx.fillStyle = `hsl(${fg} / 0.13)`;
          ctx.fill();
          if (on <= 0) continue;
          ctx.save();
          // Half marks light half a dot
          if (on < 1) {
            ctx.beginPath();
            ctx.rect(cols[i] * cw, canvas.height - (y + Math.max(on, 0.5)) * ch, cw, ch);
            ctx.clip();
          }
          ctx.beginPath();
          ctx.arc((cols[i] + 0.5) * cw, canvas.height - (y + 0.5) * ch, r, 0, Math.PI * 2);
          ctx.fillStyle = i === active || !c.passed ? `hsl(${red})` : `hsl(${fg})`;
          ctx.fill();
          ctx.restore();
        }
      });
    };
    paint.current = draw;
    const ro = new ResizeObserver(draw);
    ro.observe(canvas);
    const theme = new MutationObserver(draw);
    theme.observe(document.documentElement, { attributeFilter: ["class"] });
    return () => {
      ro.disconnect();
      theme.disconnect();
    };
  }, [active, cols, span, reduced]);

  useGSAP(
    () => {
      if (reduced) return;
      const update = (self: ScrollTrigger) => {
        reach.current = self.progress;
        paint.current();
      };
      ScrollTrigger.create({ trigger: ref.current, start: "top 88%", end: "bottom 55%", onUpdate: update, onRefresh: update });
    },
    { dependencies: [reduced] },
  );

  const at = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onPick(cols.indexOf(Math.floor(((e.clientX - r.left) / r.width) * span)));
  };

  return (
    <canvas
      ref={ref}
      aria-hidden
      className="mt-10 block h-[clamp(11rem,22vw,19rem)] w-full touch-pan-y"
      onPointerMove={at}
      onPointerDown={at}
      onPointerLeave={(e) => e.pointerType !== "touch" && onPick(-1)}
    />
  );
};

const Grades = () => {
  const [active, setActive] = useState(-1);
  const picked = courses[active];

  return (
    <section id="grades" className="pb-24 md:pb-36">
      <div className="shell">
        <Chassis>
          <Panel tone={6} className="flex flex-col justify-between gap-10">
            <div>
              <Headline className="slab-lg">University, so far</Headline>
              <p className="mt-4 text-muted-foreground">
                {grades.student.firstName} {grades.student.lastName}, {grades.student.studentNo}
              </p>
            </div>
            <GlyphDisc draw={drawCredits} className="max-w-64" />
            <p>
              {grades.overallECTS} of {DEGREE_ECTS} ECTS, which is {Math.round(ECTS_SHARE * 100)}% of the degree. {passed} of{" "}
              {courses.length} courses passed.
            </p>
          </Panel>

          <Panel tone={4} screws={["tr"]} className="md:col-span-2">
            <p className="flex flex-wrap items-baseline gap-x-4">
              <span className="slab text-[clamp(4rem,9vw,8.5rem)] leading-[0.85] tabular-nums">{grades.overallAverage}</span>
              <span className="text-lg text-muted-foreground">average grade out of 10</span>
            </p>
            <GradeColumns active={active} onPick={setActive} />
            <p className="mt-6 min-h-[3.2em] leading-snug" aria-live="off">
              {picked ? (
                <>
                  <span className="font-medium">{picked.courseName}</span>
                  <br />
                  <span className="text-muted-foreground">
                    Grade {picked.grade}, {picked.ects} ECTS, {picked.semester}
                  </span>
                </>
              ) : (
                <span className="text-muted-foreground">
                  Each column is a course, grouped by semester. Point at one to see which.
                </span>
              )}
            </p>
          </Panel>

          <Panel tone={3} className="md:col-span-3">
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between text-lg font-medium [&::-webkit-details-marker]:hidden">
                <span className="group-open:hidden">Show every course</span>
                <span className="hidden group-open:inline">Hide the courses</span>
                <span aria-hidden className="relative size-5">
                  <span className="absolute inset-x-0 top-1/2 h-[2px] -translate-y-1/2 bg-foreground" />
                  <span className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-foreground transition-transform group-open:scale-y-0" />
                </span>
              </summary>
              <div className="mt-8 grid gap-x-12 gap-y-10 lg:grid-cols-2">
                {semesters.map((s) => (
                  <table key={s.name} className="w-full self-start">
                    <caption className="pb-3 text-left">
                      <span className="slab slab-md">{s.name}</span>
                      <span className="ml-3 text-muted-foreground">
                        {s.year}
                        {average(s.courses) && `, average ${average(s.courses)}`}
                      </span>
                    </caption>
                    <thead className="sr-only">
                      <tr>
                        <th scope="col">Course</th>
                        <th scope="col">ECTS</th>
                        <th scope="col">Grade</th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.courses.map((c) => (
                        <tr key={c.courseCode} className="border-t">
                          <td className="py-2.5 pr-4 text-[0.95rem] leading-snug">
                            {c.courseName} <span className="text-muted-foreground">{c.courseCode}</span>
                          </td>
                          <td className="whitespace-nowrap py-2.5 pr-5 text-right text-[0.95rem] text-muted-foreground">
                            {c.ects} ECTS
                          </td>
                          <td className={`w-10 py-2.5 text-right text-lg font-medium tabular-nums ${c.passed ? "" : "text-signal"}`}>
                            {c.grade}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ))}
              </div>
            </details>
          </Panel>
        </Chassis>
      </div>
    </section>
  );
};

export default Grades;

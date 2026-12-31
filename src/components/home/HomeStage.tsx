import { useTheme } from "next-themes";
import { useEffect, useRef, useState } from "react";
import GlyphDisc from "@/components/GlyphDisc";
import { glyphSelection, TOYS } from "@/glyph/toys";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { useSound } from "@/hooks/use-sound";
import { contributions, desktop, presence } from "@/live/feeds";
import { gsap, ScrollTrigger } from "@/lib/scroll";
import { opening } from "@/lib/opening";
import { GRID, type Draw } from "@/glyph/screen";
import { DEPTH } from "@/three/phone";
import { PhoneStage, type Pose } from "@/three/stage";
import { BEATS, STEP_ORDER, teardown } from "./inside-state";

const yearToy = TOYS.find((t) => t.id === "year")!;

/** One LED in the middle wakes the rest: a ring runs outward and leaves the clock behind it. */
function drawOpening(age: () => number): Draw {
  return (s, t) => {
    const a = age();
    if (a > 1.05) {
      TOYS[0].draw(s, t);
      const front = (a - 1.05) * 14;
      for (let y = 0; y < GRID; y++)
        for (let x = 0; x < GRID; x++) {
          const d = Math.hypot(x - 12, y - 12) - front;
          if (d > 0) s.px[y * GRID + x] = 0;
          else if (d > -2.5) s.px[y * GRID + x] = Math.max(s.px[y * GRID + x], 1 + d / 2.5);
        }
    }
    if (a < 1.2) s.set(12, 12, Math.min(1, a * 4));
  };
}

/** Where the phone sits for each beat; portrait screens stack it above the copy. */
function poses(portrait: boolean) {
  const hero: Partial<Pose> = portrait
    ? { x: 0.12, y: -1.16, z: -3, rx: -0.16, ry: -0.3, rz: 0.1 }
    : { x: 0.5, y: -0.33, z: 0, rx: -0.12, ry: -0.42, rz: 0.08 };
  const apart: Partial<Pose> = portrait
    ? { x: 0, y: 0.26, z: -34, rx: -0.95, ry: 0, rz: 0.62, explode: 1 }
    : { x: 0.42, y: -0.06, z: -13, rx: -0.95, ry: 0, rz: 0.62, explode: 1 };
  const steps: Partial<Pose>[] = portrait
    ? [
        { x: 0.1, y: -0.1, z: -20, rz: 0.5 },
        { x: 0.05, y: 0.14, z: -20, rz: 0.75 },
        { x: 0, y: 0.32, z: -20, rz: 0.95 },
        { x: 0.1, y: 0.34, z: -20, rz: 0.4 },
      ]
    : [
        { x: 0.44, y: -0.62, z: -2, rz: 0.5 },
        { x: 0.44, y: -0.34, z: -2, rz: 0.72 },
        { x: 0.46, y: -0.1, z: -2, rz: 0.95 },
        { x: 0.46, y: -0.08, z: -2, rz: 0.42 },
      ];
  const face: Partial<Pose> = { x: 0, y: portrait ? 0 : -0.1, z: portrait ? -14 : -2, rx: 0, ry: 0, rz: 0, explode: 0 };
  return { hero, apart, steps, face };
}

const HomeStage = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<PhoneStage | null>(null);
  const [failed, setFailed] = useState(false);
  const { resolvedTheme } = useTheme();
  const dark = resolvedTheme === "dark";
  const initialDark = useRef(dark);
  const reduced = usePrefersReducedMotion();
  const { playClick } = useSound();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    let cleanup = () => {};

    const boot = async () => {
      // The print on the back is drawn with these faces
      await Promise.all([
        document.fonts.load("900 33px 'Doto Variable'"),
        document.fonts.load("400 40px 'Roboto Variable'"),
      ]).catch(() => undefined);
      if (disposed) return;
      let stage: PhoneStage;
      try {
        stage = new PhoneStage(canvas, initialDark.current);
      } catch {
        setFailed(true);
        opening.release();
        return;
      }
      stageRef.current = stage;
      stage.draw = (b, t) => (stage.pose.dive > 0.02 ? yearToy : TOYS[glyphSelection.get()]).draw(b, t);
      const unsubs = [presence, contributions, desktop].map((r) => r.subscribe(() => {}));

      const leader = document.getElementById("leader");
      const line = leader?.querySelector("polyline");
      const dot = leader?.querySelector("rect");
      stage.onFrame = () => {
        if (!leader || !line || !dot) return;
        const step = teardown.step;
        const from = document.querySelector(`[data-step="${step}"] [data-lead]`);
        leader.style.opacity = step >= 0 && from ? "1" : "0";
        if (step < 0 || !from) return;
        const to = stage.project(STEP_ORDER[step]);
        const r = from.getBoundingClientRect();
        const box = leader.getBoundingClientRect();
        const portrait = window.innerWidth < 900;
        const sx = (portrait ? r.left : r.right + 14) - box.left;
        const sy = (portrait ? r.top - 14 : r.top + r.height / 2) - box.top;
        const tx = to.x - box.left;
        const ty = to.y - box.top;
        // Straight run, then a 45° jog, the way traces are routed
        const jog = portrait ? Math.min(Math.abs(tx - sx), Math.abs(sy - ty)) : Math.min(Math.abs(ty - sy), Math.abs(tx - sx));
        const mid = portrait
          ? `${sx},${ty + jog}`
          : `${tx - jog * Math.sign(tx - sx)},${sy}`;
        line.setAttribute("points", `${sx},${sy} ${mid} ${tx},${ty}`);
        dot.setAttribute("x", String(tx - 6));
        dot.setAttribute("y", String(ty - 6));
      };

      const media = gsap.matchMedia();
      const resize = () => {
        stage.resize(canvas.clientWidth, canvas.clientHeight);
        if (reduced) stage.render();
      };
      const ro = new ResizeObserver(resize);
      ro.observe(canvas);
      resize();

      const build = (portrait: boolean) => {
        const p = poses(portrait);
        Object.assign(stage.pose, { explode: 0, reach: 10, dive: 0, dim: 0 }, p.hero);
        if (reduced) return;
        const tl = gsap.timeline({
          defaults: { ease: "sine.inOut" },
          scrollTrigger: {
            trigger: "#hero",
            start: "top top",
            endTrigger: "#inside",
            end: "bottom bottom",
            scrub: 0.7,
          },
        });
        const pose = stage.pose;
        const { open, steps, close, dive, end } = BEATS;
        tl.to(pose, { ...p.apart, duration: open - 0.15 }, 0.15);
        steps.forEach((at, i) => tl.to(pose, { ...p.steps[i], reach: DEPTH[STEP_ORDER[i]], duration: 0.4 }, at - 0.12));
        tl.to(pose, { ...p.face, reach: 10, duration: dive - close + 0.1 }, close - 0.05);
        tl.to(pose, { dive: 1, duration: end - 0.32 - dive, ease: "sine.in" }, dive);
        tl.to(pose, { dim: 1, duration: 0.2, ease: "none" }, end - 0.26);
        tl.set({}, {}, end);
      };
      media.add("(min-width: 900px)", () => build(false));
      media.add("(max-width: 899px)", () => build(true));

      const intro = gsap.timeline();
      const skip = () => intro.timeScale(3.5);
      if (opening.pending() && window.scrollY < 40) {
        const born = performance.now();
        const show = stage.draw;
        // Portrait screens are narrower than the matrix, so start a little further in
        stage.zoom = 1.62;
        stage.draw = drawOpening(() => ((performance.now() - born) / 1000) * intro.timeScale());
        stage.render();
        opening.uncover();
        window.addEventListener("wheel", skip, { passive: true, once: true });
        window.addEventListener("touchmove", skip, { passive: true, once: true });
        window.addEventListener("keydown", skip, { once: true });
        intro
          .to(stage, { zoom: 0, duration: 2.5, ease: "expo.inOut" }, 0.35)
          .add(() => {
            stage.draw = show;
          }, 2.1)
          .add(() => opening.release(), 1.95);
      } else if (!reduced) {
        opening.release();
        stage.enter = 0;
        stage.glyph.power = 0;
        intro
          .to(stage, { enter: 1, duration: 1.7, ease: "expo.out" }, 0.1)
          .to(stage.glyph, { power: 1, duration: 0.9, ease: "none" }, 1.0);
      }

      let slow = 0;
      const run = (on: boolean) => {
        window.clearInterval(slow);
        canvas.style.visibility = on ? "visible" : "hidden";
        if (reduced) {
          stage.still = true;
          if (on) slow = window.setInterval(() => stage.render(), 1000);
        } else if (on) stage.start();
        else stage.stop();
      };
      const visible = ScrollTrigger.create({
        trigger: "#hero",
        start: "top bottom",
        endTrigger: "#inside",
        end: "bottom top",
        onToggle: (self) => run(self.isActive),
        onUpdate: (self) => {
          if (!reduced) stage.kick += gsap.utils.clamp(-0.02, 0.02, self.getVelocity() / 90000);
        },
      });
      if (reduced) {
        // One settled frame is enough; the clock then ticks once a second
        for (let i = 0; i < 12; i++) stage.glyph.step(stage.draw, performance.now() / 1000, 0.1);
        stage.still = true;
        stage.render();
      }
      run(visible.isActive || window.scrollY < window.innerHeight);

      const at = (e: PointerEvent | MouseEvent) => {
        const r = canvas.getBoundingClientRect();
        return [e.clientX - r.left, e.clientY - r.top] as const;
      };
      const onPhone = (e: Event) => !(e.target as Element).closest("a, button, p, h1, h2");
      let over: string | null = null;
      const move = (e: PointerEvent) => {
        const [x, y] = at(e);
        stage.point(x, y);
        if (e.pointerType === "touch" || canvas.style.visibility === "hidden") return;
        const hit = onPhone(e) ? stage.pick(x, y) : null;
        if (hit !== over) document.documentElement.style.cursor = hit ? "pointer" : "";
        over = hit;
        if (hit === "matrix" && Math.abs(e.movementX) + Math.abs(e.movementY) > 5) stage.touchMatrix(x, y);
      };
      const click = (e: MouseEvent) => {
        if (canvas.style.visibility === "hidden" || !onPhone(e)) return;
        const [x, y] = at(e);
        const hit = stage.pick(x, y);
        if (!hit) return;
        playClick();
        if (hit === "matrix") stage.touchMatrix(x, y);
        else stage.pressButton();
        glyphSelection.next();
      };
      window.addEventListener("pointermove", move, { passive: true });
      window.addEventListener("click", click);
      // Pressing the button on the page presses the one on the phone
      const selected = glyphSelection.subscribe(() => {
        stage.pressButton();
        if (reduced) window.setTimeout(() => stage.render(), 60);
      });

      cleanup = () => {
        window.clearInterval(slow);
        window.removeEventListener("wheel", skip);
        window.removeEventListener("touchmove", skip);
        window.removeEventListener("keydown", skip);
        opening.release();
        window.removeEventListener("pointermove", move);
        window.removeEventListener("click", click);
        document.documentElement.style.cursor = "";
        intro.kill();
        visible.kill();
        media.revert();
        ro.disconnect();
        selected();
        unsubs.forEach((u) => u());
        stage.dispose();
        stageRef.current = null;
      };
    };
    void boot();
    return () => {
      disposed = true;
      cleanup();
    };
  }, [reduced, playClick]);

  useEffect(() => {
    initialDark.current = dark;
    stageRef.current?.setDark(dark, !reduced);
    if (reduced) stageRef.current?.render();
  }, [dark, reduced]);

  if (failed) {
    return (
      <div className="absolute right-[6vw] top-32 w-[min(38vw,30rem)] max-md:top-[56svh] max-md:w-[70vw]">
        <GlyphDisc draw={(b, t) => TOYS[glyphSelection.get()].draw(b, t)} />
      </div>
    );
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden
      className={reduced ? "absolute inset-x-0 top-0 h-svh w-full" : "fixed inset-0 h-lvh w-full"}
    />
  );
};

export default HomeStage;

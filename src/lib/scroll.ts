import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger, useGSAP);

let lenis: Lenis | null = null;

/** Smooth wheel scrolling, driven by the same clock as every scroll animation. */
export function startSmoothScroll() {
  const instance = new Lenis({ autoRaf: false, lerp: 0.12 });
  const tick = (time: number) => instance.raf(time * 1000);
  instance.on("scroll", ScrollTrigger.update);
  gsap.ticker.add(tick);
  gsap.ticker.lagSmoothing(0);
  lenis = instance;
  return () => {
    gsap.ticker.remove(tick);
    instance.destroy();
    lenis = null;
  };
}

export function scrollToTarget(target: string | number, immediate = false) {
  if (lenis) {
    // After a route change its cached page height is the old page's
    lenis.resize();
    lenis.scrollTo(target, { immediate, force: true, offset: typeof target === "string" ? -88 : 0 });
    return;
  }
  const el = typeof target === "string" ? document.querySelector(target) : null;
  window.scrollTo({ top: el ? el.getBoundingClientRect().top + window.scrollY - 88 : Number(target) || 0 });
}

/**
 * Jump to a section and stay on it while live data above it loads and grows the page.
 * Lets go after a few seconds, or as soon as the visitor does anything.
 */
export function holdTarget(target: string, ms = 5000) {
  const jump = () => scrollToTarget(target, true);
  const ro = new ResizeObserver(jump);
  const inputs = ["wheel", "touchstart", "pointerdown", "keydown"] as const;
  const release = () => {
    ro.disconnect();
    window.clearTimeout(id);
    inputs.forEach((e) => window.removeEventListener(e, release));
  };
  const id = window.setTimeout(release, ms);
  inputs.forEach((e) => window.addEventListener(e, release, { passive: true }));
  ro.observe(document.body);
  return release;
}

export { gsap, ScrollTrigger, useGSAP };

import type { AnchorId } from "@/three/phone";

/** Teardown steps, top layer first, matching the order the parts lift off. */
export const STEP_ORDER: AnchorId[] = ["cameras", "coil", "battery", "board"];

/*
 * The home scroll, in viewport heights: the hero is 1, then the teardown stays pinned
 * while the phone opens, shows four parts, closes, and swallows the camera.
 */
export const TEARDOWN_VH = 560;
export const BEATS = {
  open: 1.2,
  steps: [1.35, 2.05, 2.75, 3.45],
  close: 4.15,
  dive: 4.55,
  end: TEARDOWN_VH / 100,
};
/** Scroll position within the teardown section (0–1) at which each beat happens. */
export const beatToProgress = (beat: number) => (beat - 1) / (TEARDOWN_VH / 100 - 1);

/** Shared by the page (writes) and the 3D frame loop (reads), so not React state. */
export const teardown = { step: -1 };

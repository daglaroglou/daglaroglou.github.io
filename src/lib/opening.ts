/**
 * The opening shot: the first home visit of a session starts inside a single LED and
 * pulls back until it is a phone. index.html marks the page before first paint, so
 * nothing flashes while the 3D code loads.
 */
const root = document.documentElement;
const listeners = new Set<() => void>();
let released = !root.classList.contains("opening");

export const opening = {
  /** Whether this page load gets the shot. */
  pending: () => !released,
  /** The scene is drawing, so the black cover can go. */
  uncover: () => root.classList.add("opening-live"),
  /** Lets the page in. Safe to call more than once. */
  release() {
    if (released) return;
    released = true;
    root.classList.remove("opening", "opening-live");
    listeners.forEach((l) => l());
    listeners.clear();
  },
  /** Runs now, or once the shot lets the page in. */
  onRelease(fn: () => void) {
    if (released) fn();
    else listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  },
};

// Never hold the page hostage to a slow connection or a failed 3D load
if (!released) window.setTimeout(() => !root.classList.contains("opening-live") && opening.release(), 3500);

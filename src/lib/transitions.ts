/*
 * Two uses of the View Transitions API. Browsers without it, and visitors who prefer
 * reduced motion, get the plain instant change.
 */
const root = document.documentElement;
const able = () =>
  typeof document.startViewTransition === "function" && !matchMedia("(prefers-reduced-motion: reduce)").matches;

function run(kind: "theme" | "page", update: () => void | Promise<void>) {
  root.dataset.vt = kind;
  const vt = document.startViewTransition(update);
  // A second transition interrupts the first; that is not an error
  vt.ready.catch(() => undefined);
  vt.finished
    .catch(() => undefined)
    .then(() => {
      if (root.dataset.vt === kind) delete root.dataset.vt;
    });
}

/** Opens the new theme as an iris from the control that asked for it. */
export function irisFrom(el: Element, update: () => void) {
  if (!able()) return update();
  const r = el.getBoundingClientRect();
  root.style.setProperty("--iris-x", `${r.left + r.width / 2}px`);
  root.style.setProperty("--iris-y", `${r.top + r.height / 2}px`);
  run("theme", update);
}

let arrived: (() => void) | null = null;

/** The layout calls this once the new route is in the document. */
export const pageArrived = () => arrived?.();

/** Swaps pages through a grid of growing pixels. */
export function pageThrough(navigate: () => void) {
  if (!able()) return navigate();
  run("page", () => {
    const ready = new Promise<void>((done) => {
      const id = window.setTimeout(done, 800);
      arrived = () => {
        arrived = null;
        window.clearTimeout(id);
        // One task later, so scroll restoration has run as well
        window.setTimeout(done, 0);
      };
    });
    navigate();
    return ready;
  });
}

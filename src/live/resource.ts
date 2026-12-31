import { useSyncExternalStore } from "react";

export type Resource<T> = {
  get: () => ResourceState<T>;
  subscribe: (fn: () => void) => () => void;
};

export type ResourceState<T> = { data: T | null; status: "loading" | "ready" | "error" };

/**
 * A shared live value. `start` runs when the first consumer subscribes and its
 * cleanup runs when the last one leaves, so the 3D scene and the page read one feed.
 */
export function createResource<T>(
  start: (set: (data: T | null) => void, fail: () => void) => () => void,
): Resource<T> {
  let state: ResourceState<T> = { data: null, status: "loading" };
  let stop: (() => void) | null = null;
  const listeners = new Set<() => void>();
  const emit = (next: ResourceState<T>) => {
    state = next;
    listeners.forEach((l) => l());
  };
  return {
    get: () => state,
    subscribe(fn) {
      listeners.add(fn);
      stop ??= start(
        (data) => emit({ data, status: "ready" }),
        () => emit({ data: state.data, status: "error" }),
      );
      return () => {
        listeners.delete(fn);
        if (!listeners.size) {
          stop?.();
          stop = null;
        }
      };
    },
  };
}

/** A resource that refetches on an interval, skipping hidden tabs. */
export function createPoll<T>(load: () => Promise<T | null>, everyMs?: number): Resource<T> {
  return createResource<T>((set, fail) => {
    let live = true;
    const run = () => {
      load().then(
        (d) => live && set(d),
        () => live && fail(),
      );
    };
    run();
    const id = everyMs
      ? window.setInterval(() => {
          if (!document.hidden) run();
        }, everyMs)
      : 0;
    return () => {
      live = false;
      window.clearInterval(id);
    };
  });
}

export function useResource<T>(r: Resource<T>): ResourceState<T> {
  return useSyncExternalStore(r.subscribe, r.get);
}

import { useEffect, useState, type ComponentType } from "react";

/**
 * A component whose code loads only when it's needed (#156, #422). Keep one
 * per component, outside of React. `next/dynamic` would replace the page when
 * the code can't load, and remember the failure; this tries again the next
 * time it's needed (#460).
 */
export function lazyComponent<Props>(name: string, load: () => Promise<ComponentType<Props>>) {
  let loading: Promise<ComponentType<Props>> | null = null;
  const lazy = {
    loaded: null as ComponentType<Props> | null,
    load() {
      loading ??= load().then(
        (component) => (lazy.loaded = component),
        (error) => {
          loading = null;
          console.error(`${name} didn't load`, error);
          throw error;
        }
      );
      return loading;
    },
    /** Loads the code before it's needed. A failure shows once it is. */
    preload() {
      lazy.load().catch(() => {});
    },
  };
  return lazy;
}

/** The component once its code is there; at once when it already is. */
export function useLazyComponent<Props>(lazy: ReturnType<typeof lazyComponent<Props>>) {
  const [Component, setComponent] = useState(() => lazy.loaded);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (Component) return;
    let alive = true;
    lazy.load().then(
      (component) => alive && setComponent(() => component),
      () => alive && setFailed(true)
    );
    return () => {
      alive = false;
    };
  }, [lazy, Component]);
  return { Component, failed };
}

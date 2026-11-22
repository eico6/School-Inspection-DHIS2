import { useCallback, useSyncExternalStore } from "react";

// True while the window matches the CSS media query, e.g.
// useMediaQuery("(max-width: 800px)"). Updates when the window is resized.
export function useMediaQuery(query) {
  const subscribe = useCallback(
    (onChange) => {
      const list = window.matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => false,
  );
}

import { useCallback, useRef } from "react";
import { useAlert } from "@dhis2/app-runtime";

// A red DHIS2 alert that hides itself. The alert bar never hides `critical`
// alerts on its own (the duration option is ignored), so the timer is ours.
// A new message replaces the one on screen instead of stacking.
// Usage: const showError = useErrorAlert(); showError("Something failed");
export function useErrorAlert(duration = 8000) {
  const { show, hide } = useAlert(({ message }) => message, {
    critical: true,
  });
  const timer = useRef(null);
  return useCallback(
    (message) => {
      clearTimeout(timer.current);
      hide();
      show({ message });
      timer.current = setTimeout(hide, duration);
    },
    [show, hide, duration],
  );
}

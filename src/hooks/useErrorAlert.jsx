import { useCallback, useRef } from "react";
import { useAlert } from "@dhis2/app-runtime";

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

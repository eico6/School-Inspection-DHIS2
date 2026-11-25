import { useLayoutEffect, useRef } from "react";

// DHIS2 fields don't accept these aria props, so set them on the input.
export function useFieldA11y({ describedBy, required, invalid }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const target = ref.current?.querySelector(
      'input, textarea, [tabindex="0"]',
    );
    if (!target) return;
    const set = (name, value) =>
      value ? target.setAttribute(name, value) : target.removeAttribute(name);
    set("aria-describedby", describedBy);
    set("aria-required", required ? "true" : "");
    set("aria-invalid", invalid ? "true" : "");
  });
  return ref;
}

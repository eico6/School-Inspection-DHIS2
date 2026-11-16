import { useState } from "react";

// For buttons that save to DHIS2: `run(action)` awaits the action and resolves
// to true when it worked. While it runs `saving` is true; when it failed
// `problem` holds the error so the page can explain what happened.
export function useSaving() {
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState(null);

  async function run(action) {
    setSaving(true);
    setProblem(null);
    try {
      await action();
      return true;
    } catch (error) {
      setProblem(error);
      return false;
    } finally {
      setSaving(false);
    }
  }

  return { saving, problem, run };
}

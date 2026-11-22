import { useState } from "react";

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

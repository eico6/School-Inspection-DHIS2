import { useMemo } from "react";
import { useSchools } from "./SchoolsProvider";
import { usePlans } from "./PlansProvider";
import { buildPlanner } from "../utils/priority";
import { toDateString } from "../utils/plans";

// The schools and the visit plan together: every school with its reason to
// visit and its planned visit (highest priority first), and every planned
// visit with what became of it (upcoming, missed, completed).
export function usePlanner() {
  const { schools, areas, loading, error, savedAt, refetch } = useSchools();
  const plans = usePlans();
  const today = toDateString();

  const planner = useMemo(
    () => buildPlanner(schools, plans.plans, today),
    [schools, plans.plans, today],
  );

  return {
    schools: planner.schools,
    plans: planner.plans,
    areas,
    today,
    // The schools come first: without them there is nothing to show.
    loading: loading || (plans.loading && !error),
    error,
    // Set when the schools are the copy saved on this device (offline).
    savedAt,
    refetch,
    // A plan that is still loading or could not be loaded does not hide the
    // schools.
    plansLoading: plans.loading,
    plansError: plans.error,
    reloadPlans: plans.reload,
  };
}

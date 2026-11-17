import { useMemo } from "react";
import { useSchools } from "./SchoolsProvider";
import { usePlans } from "./PlansProvider";
import { buildPlanner } from "../utils/visitPlanning";
import { toDateString } from "../utils/plans";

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
    loading: loading || (plans.loading && !error),
    error,
    savedAt,
    refetch,
    plansLoading: plans.loading,
    plansError: plans.error,
    reloadPlans: plans.reload,
  };
}

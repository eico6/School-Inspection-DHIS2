import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useDataEngine } from "@dhis2/app-runtime";
import { PLANS_QUERY, SAVE_PLANS_MUTATION } from "../queries/plans";
import { fromDocument, newPlan, toDocument } from "../utils/plans";

const PlansContext = createContext({
  plans: [],
  loading: true,
  error: null,
  reload: () => {},
  addPlan: async () => {},
  reschedule: async () => {},
  cancel: async () => {},
  complete: async () => {},
});


async function readPlans(engine) {
  try {
    const { plans } = await engine.query(PLANS_QUERY);
    return fromDocument(plans);
  } catch (error) {
    if (error?.details?.httpStatusCode === 404) return [];
    throw error;
  }
}

export function PlansProvider({ children }) {
  const engine = useDataEngine();
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setPlans(await readPlans(engine));
      setError(null);
    } catch (problem) {
      setError(problem);
    } finally {
      setLoading(false);
    }
  }, [engine]);

  useEffect(() => {
    reload();
  }, [reload]);

  const value = useMemo(() => {
    const change = async (makeChanges) => {
      const next = makeChanges(await readPlans(engine));
      await engine.mutate(SAVE_PLANS_MUTATION, {
        variables: { document: toDocument(next) },
      });
      setPlans(next);
      setError(null);
    };
    const changeOne = (id, makeChanges) =>
      change((current) => {
        if (!current.some((plan) => plan.id === id)) {
          throw new Error(
            "This visit is no longer in the plan. It may have been removed on another device.",
          );
        }
        return current.map((plan) =>
          plan.id === id
            ? {
                ...plan,
                ...makeChanges(plan),
                updatedAt: new Date().toISOString(),
              }
            : plan,
        );
      });

    return {
      plans,
      loading,
      error,
      reload,
      addPlan: (fields) => change((current) => [...current, newPlan(fields)]),
      reschedule: (id, { date, time }) =>
        changeOne(id, (plan) => ({
          date,
          time,
          rescheduleCount: plan.rescheduleCount + 1,
        })),
      cancel: (id, reason) =>
        changeOne(id, () => ({ status: "CANCELLED", cancelReason: reason })),
      complete: (id, eventId) =>
        changeOne(id, () => ({ status: "COMPLETED", eventId })),
    };
  }, [engine, plans, loading, error, reload]);

  return (
    <PlansContext.Provider value={value}>{children}</PlansContext.Provider>
  );
}

export const usePlans = () => useContext(PlansContext);

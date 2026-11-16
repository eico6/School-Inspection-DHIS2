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

// The inspector's visit plan, saved in DHIS2 (see queries/plans.js). Pages only
// call usePlans(). The functions that change the plan return a promise: it
// resolves once DHIS2 has saved the change and rejects when saving failed, in
// which case the plan is unchanged.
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

// The plan as it is saved right now. DHIS2 answers "not found" until the first
// visit has been planned, which simply means an empty plan.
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
    // Every change starts from the plan as it is saved now, not from what this
    // browser tab loaded earlier. Otherwise a second tab or device would undo
    // visits that were planned somewhere else in the meantime.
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
      // fields: { schoolId, date, time, type, note, lastInspectionAt,
      //   knownInspectionIds }
      addPlan: (fields) => change((current) => [...current, newPlan(fields)]),
      reschedule: (id, { date, time }) =>
        changeOne(id, (plan) => ({
          date,
          time,
          rescheduleCount: plan.rescheduleCount + 1,
        })),
      cancel: (id, reason) =>
        changeOne(id, () => ({ status: "CANCELLED", cancelReason: reason })),
      // For the submit step: links the visit to the inspection that was saved.
      // Until then a visit counts as completed as soon as the school has a new
      // inspection (see resolvePlans in utils/plans.js).
      complete: (id, eventId) =>
        changeOne(id, () => ({ status: "COMPLETED", eventId })),
    };
  }, [engine, plans, loading, error, reload]);

  return (
    <PlansContext.Provider value={value}>{children}</PlansContext.Provider>
  );
}

export const usePlans = () => useContext(PlansContext);

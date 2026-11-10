import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useSchools } from "./SchoolsProvider";
import { addDays } from "../utils/plans";

// Where plans are stored is not decided yet (userDataStore or scheduled
// events), so they live in memory. Pages only call usePlans(); replacing the
// body of this provider with real reads and writes should not change a page.
const PlansContext = createContext({
  plans: [],
  loading: false,
  error: null,
  addPlan: () => {},
  reschedule: () => {},
  cancel: () => {},
  complete: () => {},
});

let counter = 0;
const newId = () => `example-plan-${++counter}`;

// Example plans built from the user's real schools so the page has something
// to show. Remove together with the in-memory storage.
function examplePlans(schools) {
  const [a, b, c, d] = schools;
  return [
    a && { schoolId: a.id, date: addDays(3), time: "09:00", type: a.suggested },
    b && { schoolId: b.id, date: addDays(10), time: "", type: b.suggested },
    c && {
      schoolId: c.id,
      date: addDays(-4),
      time: "10:30",
      type: c.suggested,
      note: "Head teacher asked for a visit",
    },
    d && {
      schoolId: d.id,
      date: addDays(-20),
      time: "",
      type: d.suggested,
      status: "COMPLETED",
    },
  ]
    .filter(Boolean)
    .map((plan) => ({
      id: newId(),
      status: "PLANNED",
      note: "",
      rescheduleCount: 0,
      ...plan,
    }));
}

export function PlansProvider({ children }) {
  const { schools } = useSchools();
  const [plans, setPlans] = useState([]);
  const [seeded, setSeeded] = useState(false);

  useEffect(() => {
    if (!seeded && schools.length) {
      setPlans(examplePlans(schools));
      setSeeded(true);
    }
  }, [seeded, schools]);

  const value = useMemo(() => {
    const change = (id, makeChanges) =>
      setPlans((current) =>
        current.map((plan) =>
          plan.id === id ? { ...plan, ...makeChanges(plan) } : plan,
        ),
      );
    return {
      plans,
      loading: false,
      error: null,
      addPlan: (plan) =>
        setPlans((current) => [
          ...current,
          {
            id: newId(),
            status: "PLANNED",
            note: "",
            rescheduleCount: 0,
            ...plan,
          },
        ]),
      reschedule: (id, { date, time }) =>
        change(id, (plan) => ({
          date,
          time,
          rescheduleCount: plan.rescheduleCount + 1,
        })),
      cancel: (id, reason) =>
        change(id, () => ({ status: "CANCELLED", cancelReason: reason })),
      complete: (id, eventId) =>
        change(id, () => ({ status: "COMPLETED", eventId })),
    };
  }, [plans]);

  return (
    <PlansContext.Provider value={value}>{children}</PlansContext.Provider>
  );
}

export const usePlans = () => useContext(PlansContext);

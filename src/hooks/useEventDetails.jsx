import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useDataEngine } from "@dhis2/app-runtime";
import { loadSnapshot, saveSnapshot } from "../offline/snapshot";
import {
  buildEventDetailsQuery,
  DETAILS_PER_REQUEST,
} from "../queries/schools";
import { eventsOf } from "../utils/schools";

// Priority only looks at the latest inspection and the one before it.
const NEWEST = 2;

// Skips events that already have answers (old offline copies).
function neededIds(lists) {
  const bySchool = new Map();
  for (const event of lists.flatMap(eventsOf)) {
    if (!event.occurredAt || event.dataValues) continue;
    if (!bySchool.has(event.orgUnit)) bySchool.set(event.orgUnit, []);
    bySchool.get(event.orgUnit).push(event);
  }
  const ids = [];
  for (const events of bySchool.values()) {
    events
      .sort((a, b) => b.occurredAt.localeCompare(a.occurredAt))
      .slice(0, NEWEST)
      .forEach((event) => ids.push(event.event));
  }
  return ids.sort();
}

const chunks = (items, size) =>
  Array.from({ length: Math.ceil(items.length / size) }, (_, index) =>
    items.slice(index * size, (index + 1) * size),
  );

// Fetches the answers for the newest inspections of each school and saves
// them for offline use.
export function useEventDetails(key, programId, lists) {
  const engine = useDataEngine();
  const cache = useRef(new Map());
  const tried = useRef(new Set());
  const [round, setRound] = useState(0);
  const [state, setState] = useState({ version: 0, loading: false, error: null });
  const ids = useMemo(() => (lists ? neededIds(lists) : []), [lists]);
  const idsKey = ids.join(",");
  const hasLists = Boolean(lists);

  useEffect(() => {
    if (!hasLists) return;
    const missing = idsKey
      .split(",")
      .filter((id) => id && !tried.current.has(id));
    if (missing.length === 0) return;
    let cancelled = false;
    setState((current) => ({ ...current, loading: true, error: null }));
    const remember = (events) => {
      for (const event of events) cache.current.set(event.event, event);
      missing.forEach((id) => tried.current.add(id));
    };
    Promise.all(
      chunks(missing, DETAILS_PER_REQUEST).map((part) =>
        engine.query(buildEventDetailsQuery(programId, part)),
      ),
    )
      .then((results) => {
        remember(results.flatMap((result) => eventsOf(result.events)));
        const saved = idsKey
          .split(",")
          .map((id) => cache.current.get(id))
          .filter(Boolean);
        saveSnapshot(key, saved).catch(() => {});
      })
      .catch(async (error) => {
        // Offline: use the saved copy.
        const saved = await loadSnapshot(key).catch(() => null);
        if (!saved) throw error;
        remember(saved.data);
      })
      .then(
        () =>
          !cancelled &&
          setState((current) => ({
            version: current.version + 1,
            loading: false,
            error: null,
          })),
        (error) =>
          !cancelled &&
          setState((current) => ({ ...current, loading: false, error })),
      );
    return () => {
      cancelled = true;
    };
  }, [engine, key, programId, idsKey, hasLists, round]);

  const reset = useCallback(() => {
    tried.current.clear();
    setRound((current) => current + 1);
  }, []);

  const details = useMemo(
    () => new Map(cache.current),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [state.version],
  );
  const ready = ids.every((id) => tried.current.has(id));
  return {
    details,
    pending: hasLists && !state.error && !ready,
    error: state.error,
    reset,
  };
}

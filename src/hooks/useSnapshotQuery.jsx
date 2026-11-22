import { useEffect, useState } from "react";
import { useDataQuery } from "@dhis2/app-runtime";
import { loadSnapshot, saveSnapshot } from "../offline/snapshot";

export function useSnapshotQuery(key, query, options) {
  const result = useDataQuery(query, options);
  const { data, error, loading } = result;
  const [lookup, setLookup] = useState({ key: null, saved: null });

  useEffect(() => {
    if (!data || loading) return;
    saveSnapshot(key, data).catch(() => {});
    setLookup({ key: null, saved: null });
  }, [data, loading, key]);

  useEffect(() => {
    if (!error || data) return;
    let cancelled = false;
    loadSnapshot(key)
      .then((saved) => !cancelled && setLookup({ key, saved }))
      .catch(() => !cancelled && setLookup({ key, saved: null }));
    return () => {
      cancelled = true;
    };
  }, [error, data, key]);

  if (data || !error) return { ...result, savedAt: null };
  if (lookup.key !== key) {
    return { ...result, loading: true, error: undefined, savedAt: null };
  }
  if (!lookup.saved) return { ...result, savedAt: null };
  return {
    ...result,
    data: lookup.saved.data,
    error: undefined,
    savedAt: lookup.saved.savedAt,
  };
}

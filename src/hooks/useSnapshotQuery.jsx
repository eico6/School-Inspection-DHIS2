import { useEffect, useState } from "react";
import { useDataQuery } from "@dhis2/app-runtime";
import { loadSnapshot, saveSnapshot } from "../offline/snapshot";

// useDataQuery that works without a connection. Every successful answer is
// saved on this device under `key`. When the request fails and nothing newer is
// at hand, the saved copy is used instead, and `savedAt` says when it was
// saved (null when the data is live). Same result shape as useDataQuery.
//
// key: one name per distinct read, including its variables ("history:<id>").
export function useSnapshotQuery(key, query, options) {
  const result = useDataQuery(query, options);
  const { data, error, loading } = result;
  const [lookup, setLookup] = useState({ key: null, saved: null });

  // Live data wins and is saved for next time.
  // (Not while loading: after the key changed, `data` may still be the old one.)
  useEffect(() => {
    if (!data || loading) return;
    saveSnapshot(key, data).catch(() => {}); // no storage: just no offline copy
    setLookup({ key: null, saved: null });
  }, [data, loading, key]);

  // Failed and nothing live: look for the saved copy.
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
    // still looking: do not flash the error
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

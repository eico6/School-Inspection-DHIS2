import { useMemo } from "react";
import { useDataQuery } from "@dhis2/app-runtime";
import { HISTORY_QUERY } from "../queries/history";
import { toHistoryEntry } from "../utils/inspection";
import { eventsOf } from "../utils/schools";

// Inspection history of one school, newest first.
export function useSchoolHistory(schoolId) {
  const { loading, error, data, refetch } = useDataQuery(HISTORY_QUERY, {
    variables: { schoolId },
    lazy: !schoolId, // no school (yet): do not query
  });
  const entries = useMemo(
    () =>
      eventsOf(data?.events)
        .map(toHistoryEntry)
        .sort((a, b) => b.iso.localeCompare(a.iso)),
    [data],
  );
  return { entries, loading, error, refetch };
}

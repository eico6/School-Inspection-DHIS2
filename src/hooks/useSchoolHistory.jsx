import { useMemo } from "react";
import { HISTORY_QUERY } from "../queries/history";
import { toHistoryEntry } from "../utils/inspection";
import { eventsOf } from "../utils/schools";
import { useConfig } from "./ConfigProvider";
import { useInspectionForm } from "./InspectionFormProvider";
import { useSchools } from "./SchoolsProvider";
import { useSnapshotQuery } from "./useSnapshotQuery";

export function useSchoolHistory(schoolId) {
  const { programId } = useConfig();
  const { loading, error, data, refetch, savedAt } = useSnapshotQuery(
    "history:" + schoolId,
    HISTORY_QUERY,
    {
      variables: { schoolId, programId },
      lazy: !schoolId,
    },
  );
  const typeElementId = useInspectionForm().form?.typeElementId;
  const { schools } = useSchools();
  const recommendations = schools.find((item) => item.id === schoolId)
    ?.recommendations;
  const entries = useMemo(
    () =>
      eventsOf(data?.events)
        .map((event) => {
          const entry = toHistoryEntry(event, typeElementId);
          const own = (recommendations ?? []).filter(
            (item) => item.inspectionId === entry.id,
          );
          return {
            ...entry,
            recommendations: own,
            searchText: [entry.searchText, ...own.map((item) => item.text)]
              .join(" ")
              .toLowerCase(),
          };
        })
        .sort((a, b) => b.iso.localeCompare(a.iso)),
    [data, typeElementId, recommendations],
  );
  return { entries, loading, error, refetch, savedAt };
}

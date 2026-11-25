import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
} from "react";
import { buildAreaQuery, buildSchoolsQuery } from "../queries/schools";
import { buildSchools } from "../utils/schools";
import { eventsOf } from "../utils/schools";
import { useConfig } from "./ConfigProvider";
import { useEventDetails } from "./useEventDetails";
import { useInspectionForm } from "./InspectionFormProvider";
import { useSnapshotQuery } from "./useSnapshotQuery";

const empty = {
  schools: [],
  areas: [],
  loading: true,
  error: null,
  savedAt: null, // set when the schools shown are a copy saved on this device
  refetch: () => {},
};
const SchoolsContext = createContext(empty);

// Step 2: the area is known, so the schools query can be built.
function SchoolsLoader({ areas, children }) {
  const config = useConfig();
  const query = useMemo(() => buildSchoolsQuery(areas, config), [areas, config]);
  const key = "schools:" + areas.map((area) => area.id).join(",");
  const schoolsQuery = useSnapshotQuery(key, query);
  const { data, savedAt } = schoolsQuery;
  // Step 3: the answers of the newest inspections.
  const eventLists = useMemo(
    () => (data ? areas.map((_, index) => data[`events${index}`]) : null),
    [data, areas],
  );
  const details = useEventDetails(
    "eventDetails:" + key.slice("schools:".length),
    config.programId,
    eventLists,
  );
  // Keep the old list while reloading, so it doesn't go blank.
  const lastMerged = useRef(null);
  const merged = useMemo(() => {
    if (!data || details.pending) return lastMerged.current;
    if (details.error && !lastMerged.current) return null;
    const withAnswers = { ...data };
    areas.forEach((_, index) => {
      const name = `events${index}`;
      withAnswers[name] = {
        events: eventsOf(data[name]).map(
          (event) => details.details.get(event.event) ?? event,
        ),
      };
    });
    lastMerged.current = withAnswers;
    return withAnswers;
  }, [data, areas, details.details, details.pending, details.error]);
  const loading =
    schoolsQuery.loading || (Boolean(data) && !merged && !details.error);
  const error = schoolsQuery.error ?? (merged ? null : details.error);
  const refetchSchools = schoolsQuery.refetch;
  const resetDetails = details.reset;
  const refetch = useCallback(
    (...args) => {
      resetDetails();
      return refetchSchools(...args);
    },
    [refetchSchools, resetDetails],
  );
  // The form tells the inspection type and the points to follow up. While it
  // loads the schools wait for it, so their priority does not jump; when it
  // cannot be loaded the schools are shown without them.
  const inspectionForm = useInspectionForm();
  const form = inspectionForm.form;
  const waiting = inspectionForm.loading && !form;
  const value = useMemo(
    () => ({
      schools:
        merged && !waiting ? buildSchools(areas, merged, form, config) : [],
      areas,
      loading: loading || waiting,
      error,
      savedAt,
      refetch,
    }),
    [areas, merged, form, config, waiting, loading, error, savedAt, refetch],
  );
  return (
    <SchoolsContext.Provider value={value}>{children}</SchoolsContext.Provider>
  );
}

export function SchoolsProvider({ children }) {
  const config = useConfig();
  const areaQuery = useMemo(() => buildAreaQuery(config), [config]);
  const { loading, error, data, refetch } = useSnapshotQuery("area", areaQuery);
  const areas = useMemo(() => (data?.area ? [data.area] : null), [data]);
  if (areas) return <SchoolsLoader areas={areas}>{children}</SchoolsLoader>;
  return (
    <SchoolsContext.Provider value={{ ...empty, loading, error, refetch }}>
      {children}
    </SchoolsContext.Provider>
  );
}

export const useSchools = () => useContext(SchoolsContext);

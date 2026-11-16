import React, { createContext, useContext, useMemo } from "react";
import { AREA_QUERY, buildSchoolsQuery } from "../queries/schools";
import { buildSchools } from "../utils/schools";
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

// Step 2: the assigned areas are known, so the schools query can be built.
function SchoolsLoader({ areas, children }) {
  const query = useMemo(() => buildSchoolsQuery(areas), [areas]);
  const key = "schools:" + areas.map((area) => area.id).join(",");
  const { loading, error, data, refetch, savedAt } = useSnapshotQuery(
    key,
    query,
  );
  const typeElementId = useInspectionForm().form?.typeElementId;
  const value = useMemo(
    () => ({
      schools: data ? buildSchools(areas, data, typeElementId) : [],
      areas,
      loading,
      error,
      savedAt,
      refetch,
    }),
    [areas, data, typeElementId, loading, error, savedAt, refetch],
  );
  return (
    <SchoolsContext.Provider value={value}>{children}</SchoolsContext.Provider>
  );
}

// Step 1: read the area the app works in (SCOPE_ID), then hand over to SchoolsLoader.
export function SchoolsProvider({ children }) {
  const { loading, error, data, refetch } = useSnapshotQuery("area", AREA_QUERY);
  const areas = useMemo(() => (data?.area ? [data.area] : null), [data]);
  if (areas) return <SchoolsLoader areas={areas}>{children}</SchoolsLoader>;
  return (
    <SchoolsContext.Provider value={{ ...empty, loading, error, refetch }}>
      {children}
    </SchoolsContext.Provider>
  );
}

export const useSchools = () => useContext(SchoolsContext);

import React, { createContext, useContext, useMemo } from "react";
import { useDataQuery } from "@dhis2/app-runtime";
import { AREA_QUERY, buildSchoolsQuery } from "../queries/schools";
import { buildSchools } from "../utils/schools";
import { useInspectionForm } from "./InspectionFormProvider";

const empty = {
  schools: [],
  areas: [],
  loading: true,
  error: null,
  refetch: () => {},
};
const SchoolsContext = createContext(empty);

// Step 2: the assigned areas are known, so the schools query can be built.
function SchoolsLoader({ areas, children }) {
  const query = useMemo(() => buildSchoolsQuery(areas), [areas]);
  const { loading, error, data, refetch } = useDataQuery(query);
  const typeElementId = useInspectionForm().form?.typeElementId;
  const value = useMemo(
    () => ({
      schools: data ? buildSchools(areas, data, typeElementId) : [],
      areas,
      loading,
      error,
      refetch,
    }),
    [areas, data, typeElementId, loading, error, refetch],
  );
  return (
    <SchoolsContext.Provider value={value}>{children}</SchoolsContext.Provider>
  );
}

// Step 1: read the area the app works in (SCOPE_ID), then hand over to SchoolsLoader.
export function SchoolsProvider({ children }) {
  const { loading, error, data, refetch } = useDataQuery(AREA_QUERY);
  const areas = useMemo(() => (data?.area ? [data.area] : null), [data]);
  if (areas) return <SchoolsLoader areas={areas}>{children}</SchoolsLoader>;
  return (
    <SchoolsContext.Provider value={{ ...empty, loading, error, refetch }}>
      {children}
    </SchoolsContext.Provider>
  );
}

export const useSchools = () => useContext(SchoolsContext);

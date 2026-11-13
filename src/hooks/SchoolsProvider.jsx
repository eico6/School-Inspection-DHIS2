import React, { createContext, useContext, useMemo } from "react";
import { useDataQuery } from "@dhis2/app-runtime";
import { ME_QUERY, buildSchoolsQuery } from "../queries/schools";
import { buildForm } from "../utils/form";
import { buildSchools } from "../utils/schools";

const empty = {
  schools: [],
  areas: [],
  form: null,
  loading: true,
  error: null,
  refetch: () => {},
};
const SchoolsContext = createContext(empty);

// Step 2: the assigned areas are known, so the schools query can be built.
function SchoolsLoader({ areas, children }) {
  const query = useMemo(() => buildSchoolsQuery(areas), [areas]);
  const { loading, error, data, refetch } = useDataQuery(query);
  const value = useMemo(() => {
    // The questions of the inspection form; needed to read inspection answers.
    const form = data ? buildForm(data.program) : null;
    return {
      schools: data ? buildSchools(areas, data, form) : [],
      areas,
      form,
      loading,
      error,
      refetch,
    };
  }, [areas, data, loading, error, refetch]);
  return (
    <SchoolsContext.Provider value={value}>{children}</SchoolsContext.Provider>
  );
}

// Step 1: read the assigned areas from /api/me, then hand over to SchoolsLoader.
export function SchoolsProvider({ children }) {
  const { loading, error, data, refetch } = useDataQuery(ME_QUERY);
  const areas = data?.me?.organisationUnits;
  if (areas) return <SchoolsLoader areas={areas}>{children}</SchoolsLoader>;
  return (
    <SchoolsContext.Provider value={{ ...empty, loading, error, refetch }}>
      {children}
    </SchoolsContext.Provider>
  );
}

export const useSchools = () => useContext(SchoolsContext);

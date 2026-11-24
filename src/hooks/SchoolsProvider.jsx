import React, { createContext, useContext, useMemo } from "react";
import { buildAreaQuery, buildSchoolsQuery } from "../queries/schools";
import { buildSchools } from "../utils/schools";
import { useConfig } from "./ConfigProvider";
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
  const { loading, error, data, refetch, savedAt } = useSnapshotQuery(
    key,
    query,
  );
  // The form tells the inspection type and the points to follow up. While it
  // loads the schools wait for it, so their priority does not jump; when it
  // cannot be loaded the schools are shown without them.
  const inspectionForm = useInspectionForm();
  const form = inspectionForm.form;
  const waiting = inspectionForm.loading && !form;
  const value = useMemo(
    () => ({
      schools: data && !waiting ? buildSchools(areas, data, form, config) : [],
      areas,
      loading: loading || waiting,
      error,
      savedAt,
      refetch,
    }),
    [areas, data, form, config, waiting, loading, error, savedAt, refetch],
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

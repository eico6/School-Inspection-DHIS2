import React, { createContext, useContext } from "react";
import { CircularLoader, NoticeBox } from "@dhis2/ui";
import { CONFIG_KEY, CONFIG_NAMESPACE, CONFIG_QUERY } from "../config/config";
import { useSnapshotQuery } from "./useSnapshotQuery";

const ConfigContext = createContext(null);

// Reads the app's settings from the DHIS2 data store before the rest of the
// app starts. A copy is kept on the device, so the app opens offline too.
export function ConfigProvider({ children }) {
  const { loading, data } = useSnapshotQuery("config", CONFIG_QUERY);
  if (data?.config) {
    return (
      <ConfigContext.Provider value={data.config}>
        {children}
      </ConfigContext.Provider>
    );
  }
  if (loading) return <CircularLoader aria-label="Loading" />;
  return (
    <NoticeBox error title="The app settings are missing">
      Add the entry {CONFIG_NAMESPACE}/{CONFIG_KEY} to the DHIS2 data store (see
      docs/school-inspection-config.json) and reload.
    </NoticeBox>
  );
}

// { scopeId (optional: without it the user's own org units are used), programId, recommendationsProgramId, censusDatasetId,
//   censusYears, censusComparisons, validationRules, priorityRules }
export const useConfig = () => useContext(ConfigContext);

import React, { createContext, useContext } from "react";
import { CircularLoader, NoticeBox } from "@dhis2/ui";
import { CONFIG_KEY, CONFIG_NAMESPACE, CONFIG_QUERY } from "../config/config";
import { useSnapshotQuery } from "./useSnapshotQuery";

const ConfigContext = createContext(null);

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

export const useConfig = () => useContext(ConfigContext);

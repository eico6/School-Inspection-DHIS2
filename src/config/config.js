// The app's settings live in DHIS2, in the data store: namespace
// "school-inspection", key "config" (see docs/school-inspection-config.json for
// the shape). They name the district, the programs, the census data set, the
// questions the rules refer to (by data element code) and the limits.
export const CONFIG_NAMESPACE = "school-inspection";
export const CONFIG_KEY = "config";

export const CONFIG_QUERY = {
  config: { resource: "dataStore/" + CONFIG_NAMESPACE, id: CONFIG_KEY },
};

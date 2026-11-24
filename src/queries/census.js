// The stored census values of one school (raw values, not analytics: analytics
// can lag behind). The data elements come back by code (dataElementIdScheme),
// which is what the settings pair the inspection questions with; the app picks
// the few it needs. Variables: { dataSet, schoolId, startDate, endDate }.
export const CENSUS_QUERY = {
  census: {
    resource: "dataValueSets",
    params: ({ dataSet, schoolId, startDate, endDate }) => ({
      dataSet,
      orgUnit: schoolId,
      startDate,
      endDate,
      dataElementIdScheme: "code",
    }),
  },
};

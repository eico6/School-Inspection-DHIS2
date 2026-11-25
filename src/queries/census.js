// One school's raw census values, keyed by data element code.
// Variables: { dataSet, schoolId, startDate, endDate }.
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

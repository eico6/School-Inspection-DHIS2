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

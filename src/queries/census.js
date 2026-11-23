import { CENSUS_QUESTIONS } from "../constants";

// The stored census values of one school (raw values, not analytics: we need
// a few cells and analytics can lag behind). Filtering by data element keeps
// the response small: about one value per question and year.
export const CENSUS_QUERY = {
  census: {
    resource: "dataValueSets",
    params: ({ schoolId, startDate, endDate }) => ({
      orgUnit: schoolId,
      dataElement: Object.values(CENSUS_QUESTIONS).join(","),
      startDate,
      endDate,
    }),
  },
};

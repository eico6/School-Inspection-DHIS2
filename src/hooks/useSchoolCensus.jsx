import { useMemo } from "react";
import { CENSUS_YEARS } from "../constants";
import { CENSUS_QUERY } from "../queries/census";
import { censusByQuestion } from "../utils/census";
import { useSnapshotQuery } from "./useSnapshotQuery";

// The query variables for one school: the last CENSUS_YEARS years.
export function censusVariables(schoolId) {
  const thisYear = new Date().getFullYear();
  return {
    schoolId,
    startDate: thisYear - CENSUS_YEARS + "-01-01",
    endDate: thisYear + "-12-31",
  };
}

// The latest school census values for the questions in CENSUS_QUESTIONS:
// { [questionId]: { year, value } }. Kept on the device like the history.
export function useSchoolCensus(schoolId) {
  const { data, loading, error } = useSnapshotQuery(
    "census:" + schoolId,
    CENSUS_QUERY,
    {
      variables: censusVariables(schoolId),
      lazy: !schoolId,
    },
  );
  const census = useMemo(
    () => censusByQuestion(data?.census?.dataValues),
    [data],
  );
  return { census, loading, error };
}

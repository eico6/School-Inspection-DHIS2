import { useMemo } from "react";
import { CENSUS_QUERY } from "../queries/census";
import { censusByQuestion } from "../utils/census";
import { idsByCode } from "../utils/form";
import { useConfig } from "./ConfigProvider";
import { useInspectionForm } from "./InspectionFormProvider";
import { useSnapshotQuery } from "./useSnapshotQuery";

// The query variables for one school: the census data set and the last
// config.censusYears years.
export function censusVariables(schoolId, config) {
  const thisYear = new Date().getFullYear();
  return {
    dataSet: config.censusDatasetId,
    schoolId,
    startDate: thisYear - config.censusYears + "-01-01",
    endDate: thisYear + "-12-31",
  };
}

// The latest school census values for the questions in the settings
// (censusComparisons):
// { [questionId]: { year, value } }. Kept on the device like the history.
export function useSchoolCensus(schoolId) {
  const config = useConfig();
  const { form } = useInspectionForm();
  const { data, loading, error } = useSnapshotQuery(
    "census:" + schoolId,
    CENSUS_QUERY,
    {
      variables: censusVariables(schoolId, config),
      lazy: !schoolId,
    },
  );
  const census = useMemo(
    () =>
      censusByQuestion(
        data?.census?.dataValues,
        idsByCode(form),
        config.censusComparisons,
      ),
    [data, form, config],
  );
  return { census, loading, error };
}

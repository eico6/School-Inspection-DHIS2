import { useMemo } from "react";
import { CENSUS_QUERY } from "../queries/census";
import { censusByQuestion } from "../utils/census";
import { idsByCode } from "../utils/form";
import { useConfig } from "./ConfigProvider";
import { useInspectionForm } from "./InspectionFormProvider";
import { useSnapshotQuery } from "./useSnapshotQuery";

export function censusVariables(schoolId, config) {
  const thisYear = new Date().getFullYear();
  return {
    dataSet: config.censusDatasetId,
    schoolId,
    startDate: thisYear - config.censusYears + "-01-01",
    endDate: thisYear + "-12-31",
  };
}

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

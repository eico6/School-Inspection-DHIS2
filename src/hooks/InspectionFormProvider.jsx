import React, { createContext, useContext, useMemo } from "react";
import { FORM_QUERY } from "../queries/form";
import { buildForm } from "../utils/form";
import { buildRecommendationForm } from "../utils/recommendations";
import { useSnapshotQuery } from "./useSnapshotQuery";

const InspectionFormContext = createContext({
  form: null,
  loading: true,
  error: null,
  refetch: () => {},
});

export function InspectionFormProvider({ children }) {
  const { loading, error, data, refetch } = useSnapshotQuery("form", FORM_QUERY);
  const value = useMemo(() => {
    let form = null;
    let formError = error ?? null;
    if (data?.program) {
      try {
        form = {
          ...buildForm(data.program),
          recommendations: buildRecommendationForm(data.recommendationProgram),
        };
      } catch (problem) {
        formError = problem;
      }
    }
    return { form, loading, error: formError, refetch };
  }, [data, loading, error, refetch]);
  return (
    <InspectionFormContext.Provider value={value}>
      {children}
    </InspectionFormContext.Provider>
  );
}

export const useInspectionForm = () => useContext(InspectionFormContext);

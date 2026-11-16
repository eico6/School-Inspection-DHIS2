import { useState } from "react";
import { useDataMutation } from "@dhis2/app-runtime";
import { SUBMIT_INSPECTION } from "../queries/inspection";
import { buildEvent } from "../utils/inspection";
import { useInspectionForm } from "./InspectionFormProvider";

const FALLBACK = "The inspection could not be saved. Try again.";

// DHIS2 rejects an invalid import with HTTP 409 and the report in the body, so
// the same helper reads a thrown error's details and a returned report.
function messagesFrom(report) {
  const found =
    report?.validationReport?.errorReports?.map((item) => item.message) ?? [];
  return found.length ? found : [FALLBACK];
}

// submit(school, draft) resolves to the import report on success and to null on
// failure (the messages are in `errors`). The caller keeps the draft on null.
export function useSubmitInspection() {
  const [mutate, { loading }] = useDataMutation(SUBMIT_INSPECTION);
  const [errors, setErrors] = useState([]);
  const { form } = useInspectionForm();

  async function submit(school, draft) {
    setErrors([]);
    if (!form) {
      setErrors(["The inspection form is not loaded yet. Try again."]);
      return null;
    }
    try {
      const report = await mutate({ event: buildEvent(form, school, draft) });
      if (report?.status !== "OK") {
        console.log("Import report", report); // check the shape once, then remove
        setErrors(messagesFrom(report));
        return null;
      }
      return report;
    } catch (error) {
      console.log("Import error", error.details ?? error);
      setErrors(messagesFrom(error.details));
      return null;
    }
  }

  return { submit, submitting: loading, errors };
}

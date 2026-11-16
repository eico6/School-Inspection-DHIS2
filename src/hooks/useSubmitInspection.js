import { useState } from "react";
import { useAlert, useDataMutation } from "@dhis2/app-runtime";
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
  // DHIS2 alert bars: green when saved, red when not. The text is passed to
  // show() so it can name the school.
  const { show: showSaved } = useAlert(({ message }) => message, {
    success: true,
    duration: 6000,
  });
  const { show: showFailed } = useAlert(({ message }) => message, {
    critical: true,
    duration: 10000,
  });

  function fail(messages) {
    setErrors(messages);
    showFailed({ message: "Inspection not saved. " + messages[0] });
    return null;
  }

  async function submit(school, draft) {
    setErrors([]);
    if (!form) {
      return fail(["The inspection form is not loaded yet. Try again."]);
    }
    try {
      const report = await mutate({ event: buildEvent(form, school, draft) });
      if (report?.status !== "OK") {
        return fail(messagesFrom(report));
      }
      showSaved({ message: "Inspection saved to DHIS2 for " + school.name });
      return report;
    } catch (error) {
      return fail(messagesFrom(error.details));
    }
  }

  return { submit, submitting: loading, errors };
}

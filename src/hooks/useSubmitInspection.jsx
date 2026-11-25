import { useState } from "react";
import { useAlert, useDataEngine } from "@dhis2/app-runtime";
import { buildSubmission } from "../utils/inspection";
import {
  DUPLICATE_INSPECTION_DATE,
  hasInspectionOnDate,
} from "../utils/inspectionDates";
import { addToOutbox, claimOutboxItem } from "../offline/outbox";
import { takeEventId } from "../offline/eventIds";
import { sendItem } from "../offline/sync";
import { useInspectionForm } from "./InspectionFormProvider";
import { useErrorAlert } from "./useErrorAlert";


export function useSubmitInspection() {
  const engine = useDataEngine();
  const { form } = useInspectionForm();
  const [errors, setErrors] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [submissionId, setSubmissionId] = useState(null);
  const { show: showSaved } = useAlert(({ message }) => message, {
    success: true,
    duration: 6000,
  });
  const { show: showQueued } = useAlert(({ message }) => message, {
    duration: 10000,
  });
  const showFailed = useErrorAlert(10000);

  function fail(messages) {
    setSubmissionId(null);
    setErrors(messages);
    showFailed("Inspection not saved. " + messages[0]);
    return null;
  }

  async function submit(school, draft) {
    setErrors([]);
    if (!form) {
      return fail(["The inspection form is not loaded yet. Try again."]);
    }
    if (hasInspectionOnDate(school.inspections, draft.date)) {
      return fail([DUPLICATE_INSPECTION_DATE]);
    }
    setSubmitting(true);
    try {
      // One UID for the inspection, and one for each new recommendation.
      const ids = [];
      for (let i = 0; i <= (draft.recommendations ?? []).length; i++) {
        ids.push(await takeEventId(engine));
      }
      const events = buildSubmission(form, school, draft, ids);
      // Identify our own queue entry before publishing it to the review page.
      setSubmissionId(ids[0]);
      const queued = await addToOutbox({
        events,
        school,
        type: draft.type,
        date: draft.date,
      });
      const item = await claimOutboxItem(queued.id);
      const result = await sendItem(engine, item, { keepRejected: false });

      if (result.outcome === "rejected") return fail(result.messages);
      if (result.outcome === "queued") {
        showQueued({
          message:
            "Saved on this device. It will be sent when you are back online.",
        });
        return { status: "queued" };
      }
      showSaved({ message: "Inspection saved to DHIS2 for " + school.name });
      return { status: "sent" };
    } catch (error) {
      return fail([error.message || "The inspection could not be saved."]);
    } finally {
      setSubmitting(false);
    }
  }

  return { submit, submitting, errors, submissionId };
}

import { useState } from "react";
import { useAlert, useDataEngine } from "@dhis2/app-runtime";
import { buildSubmission } from "../utils/inspection";
import { explainProblem } from "../utils/plans";
import {
  DUPLICATE_INSPECTION_DATE,
  hasInspectionOnDate,
} from "../utils/inspectionDates";
import { addToOutbox, claimOutboxItem } from "../offline/outbox";
import { takeEventId } from "../offline/eventIds";
import { sendItem } from "../offline/sync";
import { useInspectionForm } from "./InspectionFormProvider";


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
  // Saved on the device but not sent yet: a warning, not a success or an error.
  const { show: showQueued } = useAlert(({ message }) => message, {
    warning: true,
    duration: 10000,
  });

  // A failed save is shown in the box on the review page (errors), not as a pop-up.
  function fail(messages) {
    setSubmissionId(null);
    setErrors(messages);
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
          message: result.offline
            ? "Saved on this device. It will be sent when you are back online."
            : "Saved on this device, but not sent yet. " + result.message,
        });
        return { status: "queued" };
      }
      showSaved({ message: "Inspection saved to DHIS2 for " + school.name });
      return { status: "sent" };
    } catch (error) {
      return fail([
        error.message
          ? explainProblem(error)
          : "The inspection could not be saved.",
      ]);
    } finally {
      setSubmitting(false);
    }
  }

  return { submit, submitting, errors, submissionId };
}

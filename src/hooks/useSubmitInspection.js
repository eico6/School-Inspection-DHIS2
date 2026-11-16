import { useState } from "react";
import { useAlert, useDataEngine } from "@dhis2/app-runtime";
import { buildEvent } from "../utils/inspection";
import { addToOutbox, claimOutboxItem } from "../offline/outbox";
import { takeEventId } from "../offline/eventIds";
import { sendItem } from "../offline/sync";
import { useInspectionForm } from "./InspectionFormProvider";
import { useErrorAlert } from "./useErrorAlert";

// submit(school, draft) first saves the finished inspection on this device (the
// outbox), then sends it. It resolves to
//   { status: "sent" }    DHIS2 accepted it
//   { status: "queued" }  no connection: saved here, sent automatically later
//   null                  DHIS2 refused it or it could not be saved; the
//                         messages are in `errors` and the caller keeps the draft
export function useSubmitInspection() {
  const engine = useDataEngine();
  const { form } = useInspectionForm();
  const [errors, setErrors] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  // DHIS2 alert bars. The text is passed to show() so it can name the school.
  const { show: showSaved } = useAlert(({ message }) => message, {
    success: true,
    duration: 6000,
  });
  const { show: showQueued } = useAlert(({ message }) => message, {
    duration: 10000,
  });
  const showFailed = useErrorAlert(10000);

  function fail(messages) {
    setErrors(messages);
    showFailed("Inspection not saved. " + messages[0]);
    return null;
  }

  async function submit(school, draft) {
    setErrors([]);
    if (!form) {
      return fail(["The inspection form is not loaded yet. Try again."]);
    }
    setSubmitting(true);
    try {
      const eventId = await takeEventId(engine);
      const event = buildEvent(form, school, draft, eventId);
      // Saved on this device first: from here on the inspection cannot be lost.
      const queued = await addToOutbox({
        event,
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

  return { submit, submitting, errors };
}

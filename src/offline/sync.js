import { SUBMIT_INSPECTION } from "../queries/inspection";
import {
  claimOutboxItem,
  listOutbox,
  removeFromOutbox,
  STATUS,
  updateOutboxItem,
} from "./outbox";

// When the last inspection reached DHIS2 (kept on this device, for the
// "Last sent" line). Only a convenience: reading it can fail, so it never throws.
const LAST_SENT_KEY = "school-inspection:lastSentAt";
export function getLastSentAt() {
  try {
    return localStorage.getItem(LAST_SENT_KEY);
  } catch {
    return null;
  }
}
function setLastSentAt() {
  try {
    localStorage.setItem(LAST_SENT_KEY, new Date().toISOString());
  } catch {
    // storage blocked: the line simply stays empty
  }
}

const FALLBACK = "The inspection could not be saved. Try again.";

// DHIS2 rejects an invalid import with HTTP 409 and the import report in the
// error details; the same helper reads a thrown error's details and a returned
// report.
export function messagesFrom(report) {
  const found =
    report?.validationReport?.errorReports?.map((item) => item.message) ?? [];
  return found.length ? found : [FALLBACK];
}

// Did DHIS2 read the inspection and refuse it? Then sending it again as it is
// will not help. Everything else (no connection, expired login, server
// trouble) is worth another try later.
const isRejection = (error) => Boolean(error?.details?.validationReport);

// Send one claimed item (status "sending"). Returns
//   { outcome: "sent" }                      DHIS2 accepted it; it is removed
//   { outcome: "rejected", messages }        DHIS2 refused it
//   { outcome: "queued", message }           not sent; it stays in the outbox
// keepRejected: true (background sync) keeps a refused item as "failed" so the
// inspector can see it. false (the inspector is looking at the form) removes it
// and leaves fixing the form to them.
export async function sendItem(engine, item, { keepRejected }) {
  const refused = async (messages) => {
    if (keepRejected) {
      await updateOutboxItem(item.id, {
        status: STATUS.FAILED,
        lastError: messages.join(" "),
      });
    } else {
      await removeFromOutbox(item.id);
    }
    return { outcome: "rejected", messages };
  };

  try {
    const report = await engine.mutate(SUBMIT_INSPECTION, {
      variables: { event: item.event },
    });
    if (report?.status !== "OK") return refused(messagesFrom(report));
    setLastSentAt();
    await removeFromOutbox(item.id); // also tells the screens to refresh
    return { outcome: "sent", report };
  } catch (error) {
    if (isRejection(error)) return refused(messagesFrom(error.details));
    const message =
      error?.type === "network"
        ? "No connection to DHIS2."
        : (error?.message ?? FALLBACK);
    await updateOutboxItem(item.id, {
      status: STATUS.WAITING,
      lastError: message,
    });
    return { outcome: "queued", message };
  }
}

// The inspector asks to try a failed item again.
export async function retryItem(engine, id) {
  await updateOutboxItem(id, { status: STATUS.WAITING, lastError: null });
  await sendAll(engine);
}

let running = false;

// Send everything that is waiting, oldest first. Stops at the first item that
// could not be sent for lack of a connection. Safe to call often.
export async function sendAll(engine) {
  if (running) return;
  running = true;
  try {
    for (const { id, status } of await listOutbox()) {
      if (status !== STATUS.WAITING) continue;
      const item = await claimOutboxItem(id);
      if (!item) continue;
      const result = await sendItem(engine, item, { keepRejected: true });
      if (result.outcome === "queued") break;
    }
  } finally {
    running = false;
  }
}

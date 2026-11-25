import { SUBMIT_INSPECTION } from "../queries/inspection";
import { INSPECTION_DATES_QUERY } from "../queries/history";
import { explainProblem } from "../utils/plans";
import {
  DUPLICATE_INSPECTION_DATE,
  hasInspectionOnDate,
} from "../utils/inspectionDates";
import {
  claimOutboxItem,
  listOutbox,
  removeFromOutbox,
  STATUS,
  updateOutboxItem,
} from "./outbox";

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

export function messagesFrom(report) {
  const found =
    report?.validationReport?.errorReports?.map((item) => item.message) ?? [];
  return found.length ? found : [FALLBACK];
}

const isRejection = (error) => Boolean(error?.details?.validationReport);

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
    const history = await engine.query(INSPECTION_DATES_QUERY, {
      variables: {
        schoolId: item.school.id,
        programId: (item.events ?? [item.event])[0].program,
      },
    });
    const inspections = history.events?.events ?? history.events?.instances;
    if (!Array.isArray(inspections)) {
      throw new Error("Could not check existing inspection dates. Try again.");
    }
    if (hasInspectionOnDate(inspections, item.date, item.id)) {
      return refused([DUPLICATE_INSPECTION_DATE]);
    }
    const report = await engine.mutate(SUBMIT_INSPECTION, {
      variables: { events: item.events ?? [item.event] },
    });
    if (report?.status !== "OK") return refused(messagesFrom(report));
    setLastSentAt();
    await removeFromOutbox(item.id);
    return { outcome: "sent", report };
  } catch (error) {
    if (isRejection(error)) return refused(messagesFrom(error.details));
    const offline = error?.type === "network";
    const message = offline
      ? "No connection to DHIS2."
      : error?.message
        ? explainProblem(error)
        : FALLBACK;
    await updateOutboxItem(item.id, {
      status: STATUS.WAITING,
      lastError: message,
    });
    return { outcome: "queued", message, offline };
  }
}

export async function retryItem(engine, id) {
  await updateOutboxItem(id, { status: STATUS.WAITING, lastError: null });
  return sendAll(engine);
}

let running = false;

// Sends the waiting inspections in order. Returns how many reached DHIS2.
export async function sendAll(engine) {
  if (running) return 0;
  running = true;
  let sent = 0;
  try {
    for (const { id, status } of await listOutbox()) {
      if (status !== STATUS.WAITING) continue;
      const item = await claimOutboxItem(id);
      if (!item) continue;
      const result = await sendItem(engine, item, { keepRejected: true });
      if (result.outcome === "sent") sent += 1;
      if (result.outcome === "queued") break;
    }
    return sent;
  } finally {
    running = false;
  }
}

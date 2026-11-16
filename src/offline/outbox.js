import { getDb, OUTBOX } from "./db";

// The outbox holds finished inspections until DHIS2 has accepted them.
// An item is { id, event, school, type, date, status, attempts, lastError,
// createdAt, updatedAt, sentAt }:
//   id        the event UID (also inside `event`), so the same inspection can
//             never be queued twice
//   event     the exact body for POST /api/tracker, never changed after saving
//   school    { id, name }, type and date: only for showing the queue
export const STATUS = {
  WAITING: "waiting", // saved on this device, not sent yet
  SENDING: "sending", // a send is in progress
  FAILED: "failed", // DHIS2 refused it: needs the inspector to act
};

const now = () => new Date().toISOString();

// Screens that show the queue ask to be told when it changes.
const listeners = new Set();
export function onOutboxChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const changed = () => listeners.forEach((listener) => listener());

// Save a finished inspection. Rejects if the same event UID is already queued.
export async function addToOutbox({ event, school, type, date }) {
  const item = {
    id: event.event,
    event,
    school: { id: school.id, name: school.name },
    type,
    date,
    status: STATUS.WAITING,
    attempts: 0,
    lastError: null,
    createdAt: now(),
    updatedAt: now(),
    sentAt: null,
  };
  const db = await getDb();
  await db.add(OUTBOX, item); // add, not put: never overwrite a queued item
  changed();
  return item;
}

// Oldest first, which is the order they are sent in.
export async function listOutbox() {
  const db = await getDb();
  return db.getAllFromIndex(OUTBOX, "createdAt");
}

export async function countOutbox() {
  const db = await getDb();
  return db.count(OUTBOX);
}

// Change an item's progress (status, attempts, lastError, sentAt). The saved
// inspection itself (`event`) and its id can never be changed here. The read
// and the write are one transaction, so two updates cannot overwrite each other.
export async function updateOutboxItem(id, changes) {
  const { event: _event, id: _id, ...allowed } = changes;
  const db = await getDb();
  const tx = db.transaction(OUTBOX, "readwrite");
  const item = await tx.store.get(id);
  if (!item) {
    await tx.done;
    return null;
  }
  const updated = { ...item, ...allowed, updatedAt: now() };
  await tx.store.put(updated);
  await tx.done;
  changed();
  return updated;
}

// Take an item for sending: waiting → sending, as one transaction. Returns the
// item, or null when someone else already took it (or it is gone). This keeps
// a submit and the background sync from sending the same item at once.
export async function claimOutboxItem(id) {
  const db = await getDb();
  const tx = db.transaction(OUTBOX, "readwrite");
  const item = await tx.store.get(id);
  if (!item || item.status !== STATUS.WAITING) {
    await tx.done;
    return null;
  }
  const claimed = {
    ...item,
    status: STATUS.SENDING,
    attempts: item.attempts + 1,
    updatedAt: now(),
  };
  await tx.store.put(claimed);
  await tx.done;
  changed();
  return claimed;
}

// Only after DHIS2 confirmed the inspection (or the inspector deleted it).
export async function removeFromOutbox(id) {
  const db = await getDb();
  await db.delete(OUTBOX, id);
  changed();
}

// If the app was closed during a send, that item is stuck on "sending".
// Call once at start-up: such items go back to waiting.
export async function resetInterruptedSends() {
  const db = await getDb();
  const tx = db.transaction(OUTBOX, "readwrite");
  for (const item of await tx.store.getAll()) {
    if (item.status === STATUS.SENDING) {
      await tx.store.put({
        ...item,
        status: STATUS.WAITING,
        updatedAt: now(),
      });
    }
  }
  await tx.done;
  changed();
}

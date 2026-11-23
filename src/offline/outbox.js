import { getDb, OUTBOX } from "./db";
import {
  DUPLICATE_INSPECTION_DATE,
  hasQueuedInspectionOnDate,
} from "../utils/inspectionDates";



export const STATUS = {
  WAITING: "waiting", 
  SENDING: "sending",
  FAILED: "failed",
};

const now = () => new Date().toISOString();

const listeners = new Set();
export function onOutboxChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
const changed = () => listeners.forEach((listener) => listener());

export async function addToOutbox({ events, school, type, date }) {
  const item = {
    id: events[0].event, // the inspection; the recommendations follow it
    events,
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
  const tx = db.transaction(OUTBOX, "readwrite");
  const existing = await tx.store.getAll();
  if (hasQueuedInspectionOnDate(existing, school.id, date)) {
    await tx.done;
    throw new Error(DUPLICATE_INSPECTION_DATE);
  }
  await tx.store.add(item);
  await tx.done;
  changed();
  return item;
}

export async function listOutbox() {
  const db = await getDb();
  return db.getAllFromIndex(OUTBOX, "createdAt");
}

export async function countOutbox() {
  const db = await getDb();
  return db.count(OUTBOX);
}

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

export async function removeFromOutbox(id) {
  const db = await getDb();
  await db.delete(OUTBOX, id);
  changed();
}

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

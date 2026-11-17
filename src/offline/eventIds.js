import { getDb, EVENT_IDS } from "./db";

// 
const TARGET = 10;
const LOW = 3;

async function fetchIds(engine, limit) {
  const data = await engine.query({
    ids: { resource: "system/id", params: { limit } },
  });
  return data.ids.codes;
}

export async function refillEventIds(engine) {
  const db = await getDb();
  const missing = TARGET - (await db.count(EVENT_IDS));
  if (missing <= 0) return;
  const codes = await fetchIds(engine, missing);
  const tx = db.transaction(EVENT_IDS, "readwrite");
  for (const id of codes) await tx.store.put({ id });
  await tx.done;
}

export async function takeEventId(engine) {
  const db = await getDb();
  const tx = db.transaction(EVENT_IDS, "readwrite");
  const cursor = await tx.store.openCursor();
  if (cursor) {
    const { id } = cursor.value;
    await cursor.delete();
    await tx.done;
    if ((await db.count(EVENT_IDS)) < LOW) {
      refillEventIds(engine).catch(() => {});
    }
    return id;
  }
  await tx.done;
  try {
    const [id] = await fetchIds(engine, 1);
    return id;
  } catch {
    throw new Error(
      "No connection, and no inspection numbers are saved on this device yet. Connect once and try again.",
    );
  }
}

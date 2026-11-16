import { getDb, EVENT_IDS } from "./db";

// Every inspection needs its own UID before it is sent. They come from DHIS2
// (/api/system/id) and are kept here, so an inspection finished without a
// connection still gets one. The same UID on a retry means a retry can never
// create a second inspection.
const TARGET = 10; // keep about this many
const LOW = 3; // top up when fewer are left

async function fetchIds(engine, limit) {
  const data = await engine.query({
    ids: { resource: "system/id", params: { limit } },
  });
  return data.ids.codes;
}

// Top up the stock. Needs a connection; call it when the app is online.
export async function refillEventIds(engine) {
  const db = await getDb();
  const missing = TARGET - (await db.count(EVENT_IDS));
  if (missing <= 0) return;
  const codes = await fetchIds(engine, missing);
  const tx = db.transaction(EVENT_IDS, "readwrite");
  for (const id of codes) await tx.store.put({ id });
  await tx.done;
}

// One UID for a new inspection: from the stock, or straight from DHIS2 when
// the stock is empty. Throws a plain Error when there is none and no connection.
export async function takeEventId(engine) {
  const db = await getDb();
  const tx = db.transaction(EVENT_IDS, "readwrite");
  const cursor = await tx.store.openCursor();
  if (cursor) {
    const { id } = cursor.value;
    await cursor.delete();
    await tx.done;
    if ((await db.count(EVENT_IDS)) < LOW) {
      refillEventIds(engine).catch(() => {}); // later, when there is a connection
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

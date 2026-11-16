import { getDb, SNAPSHOT } from "./db";

// Saved copy of what DHIS2 last answered, one entry per read.
export async function saveSnapshot(key, data) {
  const db = await getDb();
  await db.put(SNAPSHOT, { key, data, savedAt: new Date().toISOString() });
}

// { data, savedAt } or null when nothing was saved under this key.
export async function loadSnapshot(key) {
  const db = await getDb();
  return (await db.get(SNAPSHOT, key)) ?? null;
}

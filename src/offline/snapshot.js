import { getDb, SNAPSHOT } from "./db";

export async function saveSnapshot(key, data) {
  const db = await getDb();
  await db.put(SNAPSHOT, { key, data, savedAt: new Date().toISOString() });
}

export async function loadSnapshot(key) {
  const db = await getDb();
  return (await db.get(SNAPSHOT, key)) ?? null;
}

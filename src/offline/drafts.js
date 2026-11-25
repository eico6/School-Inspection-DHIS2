import { DRAFTS, getDb } from "./db";

const KEY = "current";

export const DRAFT_DAYS = 7;

export async function saveDraftRecord({ userId, school, draft }) {
  const record = {
    id: KEY,
    userId,
    schoolId: school.id,
    schoolName: school.name,
    savedAt: new Date().toISOString(),
    draft,
  };
  const db = await getDb();
  await db.put(DRAFTS, record);
  return record;
}

export async function loadDraftRecord(userId) {
  const db = await getDb();
  const record = await db.get(DRAFTS, KEY);
  if (!record) return null;
  const age = Date.now() - new Date(record.savedAt).getTime();
  if (record.userId !== userId || age > DRAFT_DAYS * 24 * 60 * 60 * 1000) {
    await db.delete(DRAFTS, KEY);
    return null;
  }
  return record;
}

export async function deleteDraftRecord() {
  const db = await getDb();
  await db.delete(DRAFTS, KEY);
}

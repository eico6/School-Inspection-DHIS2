import { openDB } from "idb";

const DB_NAME = "school-inspection";
const DB_VERSION = 4;

export const OUTBOX = "outbox";

export const EVENT_IDS = "eventIds";

export const SNAPSHOT = "snapshot";

export const DRAFTS = "drafts";

let opening = null;

export function getDb() {
  if (!opening) {
    opening = openDB(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains(OUTBOX)) {
          const store = db.createObjectStore(OUTBOX, { keyPath: "id" });
          store.createIndex("createdAt", "createdAt");
        }
        if (!db.objectStoreNames.contains(EVENT_IDS)) {
          db.createObjectStore(EVENT_IDS, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(SNAPSHOT)) {
          db.createObjectStore(SNAPSHOT, { keyPath: "key" });
        }
        if (!db.objectStoreNames.contains(DRAFTS)) {
          db.createObjectStore(DRAFTS, { keyPath: "id" });
        }
      },
    }).catch((error) => {
      opening = null;
      throw error;
    });
  }
  return opening;
}

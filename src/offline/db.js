import { openDB } from "idb";

// The app's local database (IndexedDB). It survives reloads and offline use.
// Change DB_VERSION and the `upgrade` function together whenever a store or an
// index is added; never edit an old version's shape in place.
const DB_NAME = "school-inspection";
const DB_VERSION = 3;

// Finished inspections waiting to be sent to DHIS2, keyed by event UID.
export const OUTBOX = "outbox";

// Event UIDs fetched from DHIS2 while online, so an inspection can get its
// UID when there is no connection. { id }
export const EVENT_IDS = "eventIds";

// The last successful answer of each read (form, schools, history), so the app
// can still show data when DHIS2 cannot be reached. { key, data, savedAt }
export const SNAPSHOT = "snapshot";

let opening = null;

// One shared connection. A failed open is not remembered, so the next call
// tries again (for example when the browser blocked storage for a moment).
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
      },
    }).catch((error) => {
      opening = null;
      throw error;
    });
  }
  return opening;
}

// Shared helpers for inspection data. UIDs and rules live here only.

// School Inspection event program (see CLAUDE.md).
export const PROGRAM_ID = "UxK2o06ScIe";

// Schools are org unit level 4 (1 National, 2 Region, 3 District, 4 School).
export const SCHOOL_LEVEL = 4;

// A school inspected within the last six months gets a follow-up suggested.
export const FOLLOW_UP_WINDOW_DAYS = 183;

const DAY_MS = 24 * 60 * 60 * 1000;

export const daysSince = (iso) =>
  Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS);

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

// "6 weeks ago", "2 months ago", "1.5 years ago" (wording from the Figma).
export const formatAgo = (days) => {
  if (days < 1) return "today";
  if (days < 7) return days === 1 ? "yesterday" : `${days} days ago`;
  if (days < 60) {
    const weeks = Math.floor(days / 7);
    return weeks === 1 ? "1 week ago" : `${weeks} weeks ago`;
  }
  if (days < 365) return `${Math.floor(days / 30.44)} months ago`;
  const years = Math.round((days / 365.25) * 2) / 2;
  return years === 1 ? "1 year ago" : `${years} years ago`;
};

// iso = date of the latest inspection, or undefined if never inspected.
export const suggestNextType = (iso) =>
  iso && daysSince(iso) <= FOLLOW_UP_WINDOW_DAYS ? "Follow-up" : "Routine";

// DHIS2 sends booleans as the strings "true" and "false".
export const formatValue = (value) => {
  if (value === "true") return "Yes";
  if (value === "false") return "No";
  return value;
};

// --- Notes: app metadata is stored in event notes (see inspection-api-overview.md)

const TYPE_NOTE = /^\[INSPECTION type=(ROUTINE|FOLLOW_UP)\]/;
const REC_NOTE = /^\[REC id=(\S+) status=([A-Z_]+)\]\s*([\s\S]*)$/;
const TYPE_LABELS = { ROUTINE: "Routine", FOLLOW_UP: "Follow-up" };

// "Routine" | "Follow-up" | null. null = older event without a type note, so the
// recorded type is unknown (the DHIS2 status is not an inspection type).
export const inspectionTypeOf = (notes = []) => {
  for (const note of notes) {
    const match = TYPE_NOTE.exec((note.value ?? "").trim());
    if (match) return TYPE_LABELS[match[1]];
  }
  return null;
};

// One entry per recommendation id; the newest note (storedAt) gives the status.
export function parseRecommendations(notes = []) {
  const byId = new Map();
  for (const note of notes) {
    const match = REC_NOTE.exec((note.value ?? "").trim());
    if (!match) continue;
    const [, id, status, text] = match;
    const storedAt = note.storedAt ?? "";
    const current = byId.get(id);
    if (!current || storedAt >= current.storedAt) {
      byId.set(id, {
        id,
        status,
        text: text.trim() || current?.text || "",
        storedAt,
      });
    }
  }
  return [...byId.values()];
}

// Ordinary comments: anything that is not one of our two prefixes.
const isPlainNote = (value) =>
  !TYPE_NOTE.test(value) && !REC_NOTE.test(value) && value.length > 0;

// Status wording used in the school log (Figma: "3 open", "2 done").
const STATUS_WORDS = {
  NOT_STARTED: "open",
  DONE: "done",
  PARTLY_DONE: "partly done",
};
const STATUS_ORDER = ["NOT_STARTED", "PARTLY_DONE", "DONE"];

export function summariseRecommendations(recommendations) {
  const counts = {};
  for (const rec of recommendations) {
    counts[rec.status] = (counts[rec.status] ?? 0) + 1;
  }
  const statuses = [
    ...STATUS_ORDER.filter((status) => counts[status]),
    ...Object.keys(counts).filter((status) => !STATUS_ORDER.includes(status)),
  ];
  return {
    total: recommendations.length,
    parts: statuses.map(
      (status) =>
        `${counts[status]} ${STATUS_WORDS[status] ?? status.toLowerCase().replace(/_/g, " ")}`,
    ),
  };
}

export function inspectorName(event) {
  const user = event.createdBy;
  const fullName = [user?.firstName, user?.surname].filter(Boolean).join(" ");
  return (
    user?.displayName ||
    fullName ||
    user?.username ||
    event.notes?.find((note) => note.createdBy?.displayName)?.createdBy
      .displayName ||
    null
  );
}

// One row of a school's inspection history (the "school log").
export function toHistoryEntry(event) {
  const notes = event.notes ?? [];
  const recommendations = parseRecommendations(notes);
  const comments = notes
    .map((note) => (note.value ?? "").trim())
    .filter(isPlainNote);
  return {
    id: event.event,
    iso: event.occurredAt,
    date: formatDate(event.occurredAt),
    ago: formatAgo(daysSince(event.occurredAt)),
    type: inspectionTypeOf(notes),
    inspector: inspectorName(event),
    recommendations,
    searchText: [...comments, ...recommendations.map((rec) => rec.text)]
      .join(" ")
      .toLowerCase(),
  };
}

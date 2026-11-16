// Shared helpers for inspection data. UIDs and rules live here only.
import { PROGRAM_ID } from "../constants";
import { typeOptions } from "./form";
import { addDays, toDateString } from "./plans";

// School Inspection event program (see CLAUDE.md). The stage and the
// Inspection Type data element are read from DHIS2, see utils/form.js.
export { PROGRAM_ID };

// Look-ups both ways: label ("Routine") → code, and code → label.
export const TYPE_CODES = Object.fromEntries(
  typeOptions.map((option) => [option.label, option.code]),
);
const TYPE_LABELS = Object.fromEntries(
  typeOptions.map((option) => [option.code, option.label]),
);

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

// Last day ("YYYY-MM-DD") a follow-up of the inspection on `iso` can take place.
export const followUpDeadline = (iso) =>
  addDays(FOLLOW_UP_WINDOW_DAYS, new Date(iso.slice(0, 10) + "T12:00:00"));

// iso = date of the latest inspection, or undefined if never inspected.
// on = the day of the next visit ("YYYY-MM-DD"), today unless a visit is planned.
export const suggestNextType = (iso, on = toDateString()) =>
  iso && on <= followUpDeadline(iso) ? "Follow-up" : "Routine";

// DHIS2 sends booleans as the strings "true" and "false".
export const formatValue = (value) => {
  if (value === "true") return "Yes";
  if (value === "false") return "No";
  return value;
};

// "Routine" | "Follow-up" | null, from the Inspection Type data value.
// null = the event has no type, so the recorded type is unknown (the DHIS2
// status is not an inspection type), or the form is not loaded yet.
// typeElementId comes from the loaded form (useInspectionForm).
export const inspectionTypeOf = (event, typeElementId) => {
  const code = event.dataValues?.find(
    (item) => item.dataElement === typeElementId
  )?.value;
  return TYPE_LABELS[code] ?? null;
};

// --- Notes: recommendations are stored in event notes (see inspection-api-overview.md)

const REC_NOTE = /^\[REC id=(\S+) status=([A-Z_]+)\]\s*([\s\S]*)$/;

// A recommendation is open until a follow-up marks it as done.
export const isOpenRecommendation = (recommendation) =>
  recommendation.status !== "DONE";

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

// Ordinary comments: anything that is not a recommendation note.
const isPlainNote = (value) => !REC_NOTE.test(value) && value.length > 0;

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
        `${counts[status]} ${
          STATUS_WORDS[status] ?? status.toLowerCase().replace(/_/g, " ")
        }`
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

// The answers of one inspection: { [dataElementId]: value }. Values are
// strings, as DHIS2 stores them ("true", "3", "20").
export const valuesOf = (event) =>
  Object.fromEntries(
    (event.dataValues ?? []).map((item) => [item.dataElement, item.value]),
  );

// One row of a school's inspection history (the "school log").
export function toHistoryEntry(event, typeElementId) {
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
    type: inspectionTypeOf(event, typeElementId),
    inspector: inspectorName(event),
    recommendations,
    // Answers of that visit: { [dataElementId]: value }
    values: valuesOf(event),
    searchText: [...comments, ...recommendations.map((rec) => rec.text)]
      .join(" ")
      .toLowerCase(),
  };
}

// --- Saving a new inspection (POST /api/tracker, see inspection-api-overview.md)

// Body for one new inspection. Routine and follow-up inspections use the same
// shape; only the Inspection Type value differs.
//   eventId: the UID of this inspection (offline/eventIds.js)
//   form:   the loaded form (useInspectionForm): { stageId, typeElementId }
//   school: { id }
//   draft:  { type: "Routine" | "Follow-up", date: "YYYY-MM-DD",
//             answers: { [dataElementId]: value }, recommendations: [{ id, text }] }
// Blank answers are left out, never sent as 0 or false.
export function buildEvent(form, school, draft, eventId) {
  const typeCode = TYPE_CODES[draft.type];
  if (!typeCode) throw new Error("Choose the inspection type first.");
  const answers = Object.entries(draft.answers ?? {})
    .filter(([, value]) => value !== "" && value != null)
    .map(([dataElement, value]) => ({ dataElement, value: String(value) }));
  return {
    event: eventId,
    program: PROGRAM_ID,
    programStage: form.stageId,
    orgUnit: school.id,
    occurredAt: draft.date,
    status: "COMPLETED",
    dataValues: [
      { dataElement: form.typeElementId, value: typeCode },
      ...answers,
    ],
    notes: (draft.recommendations ?? []).map((rec) => ({
      value: `[REC id=${rec.id} status=NOT_STARTED] ${rec.text}`,
    })),
  };
}

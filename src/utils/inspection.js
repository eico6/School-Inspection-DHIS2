import { PROGRAM_ID } from "../constants";
import { typeOptions } from "./form";
import { addDays, toDateString } from "./plans";


export { PROGRAM_ID };

export const TYPE_CODES = Object.fromEntries(
  typeOptions.map((option) => [option.label, option.code]),
);
const TYPE_LABELS = Object.fromEntries(
  typeOptions.map((option) => [option.code, option.label]),
);

export const SCHOOL_LEVEL = 4;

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

export const followUpDeadline = (iso) =>
  addDays(FOLLOW_UP_WINDOW_DAYS, new Date(iso.slice(0, 10) + "T12:00:00"));

export const suggestNextType = (iso, on = toDateString()) =>
  iso && on <= followUpDeadline(iso) ? "Follow-up" : "Routine";

export const formatValue = (value) => {
  if (value === "true") return "Yes";
  if (value === "false") return "No";
  return value;
};

export const inspectionTypeOf = (event, typeElementId) => {
  const code = event.dataValues?.find(
    (item) => item.dataElement === typeElementId
  )?.value;
  return TYPE_LABELS[code] ?? null;
};


const REC_NOTE = /^\[REC id=(\S+) status=([A-Z_]+)\]\s*([\s\S]*)$/;

export const isOpenRecommendation = (recommendation) =>
  recommendation.status !== "DONE";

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

export const valuesOf = (event) =>
  Object.fromEntries(
    (event.dataValues ?? []).map((item) => [item.dataElement, item.value]),
  );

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
    values: valuesOf(event),
    searchText: [...comments, ...recommendations.map((rec) => rec.text)]
      .join(" ")
      .toLowerCase(),
  };
}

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

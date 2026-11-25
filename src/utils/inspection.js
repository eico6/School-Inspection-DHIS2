import { typeOptions } from "./form";
import { addDays, toDateString } from "./plans";
import {
  DONE,
  isOpenRecommendation,
  newRecommendationEvent,
  updatedRecommendationEvent,
} from "./recommendations";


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
  if (days < 1) return "Today";
  if (days < 7) return days === 1 ? "Yesterday" : `${days} days ago`;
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

// Follow-up when the school was inspected within the last 6 months of `on`
// AND the last inspection left something to follow up (a problem or an open
// recommendation). Otherwise Routine.
export const suggestNextType = (
  iso,
  on = toDateString(),
  somethingToFollowUp = true,
) =>
  iso && somethingToFollowUp && on <= followUpDeadline(iso)
    ? "Follow-up"
    : "Routine";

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
  const comments = (event.notes ?? [])
    .map((note) => (note.value ?? "").trim())
    .filter(Boolean);
  return {
    id: event.event,
    iso: event.occurredAt,
    date: formatDate(event.occurredAt),
    ago: formatAgo(daysSince(event.occurredAt)),
    type: inspectionTypeOf(event, typeElementId),
    inspector: inspectorName(event),
    // Filled in by useSchoolHistory: the recommendation events of this inspection.
    recommendations: [],
    values: valuesOf(event),
    searchText: comments.join(" ").toLowerCase(),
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
    program: form.programId,
    programStage: form.stageId,
    orgUnit: school.id,
    occurredAt: draft.date,
    status: "COMPLETED",
    dataValues: [
      { dataElement: form.typeElementId, value: typeCode },
      ...answers,
    ],
  };
}

// Everything one submit sends, in one import: the inspection, a recommendation
// event for each new recommendation, and the earlier recommendations the
// inspector ticked as done (their events, updated). All or nothing.
// ids: one event UID for the inspection, then one per new recommendation.
export function buildSubmission(form, school, draft, ids) {
  const [inspectionId, ...recommendationIds] = ids;
  const inspection = buildEvent(form, school, draft, inspectionId);
  const recommendations = (draft.recommendations ?? []).map((item, index) =>
    newRecommendationEvent(
      form.recommendations,
      school,
      draft,
      inspectionId,
      recommendationIds[index],
      item.text,
    ),
  );
  // Earlier recommendations the inspector ticked as done (in any inspection).
  const done = (school.recommendations ?? [])
    .filter(
      (item) => isOpenRecommendation(item) && draft.statuses?.[item.id] === DONE,
    )
    .map((item) =>
      updatedRecommendationEvent(form.recommendations, item, DONE),
    );
  return [inspection, ...recommendations, ...done];
}

// Visit plans. Dates are "YYYY-MM-DD" strings, so they compare as text.
// A plan's stored status is PLANNED, COMPLETED or CANCELLED. "Missed" is not
// stored: it is a PLANNED visit whose date has passed without an inspection.

const DAY_MS = 24 * 60 * 60 * 1000;

const pad = (n) => String(n).padStart(2, "0");

// Local date, not UTC, so "today" is right for inspectors in any timezone.
export const toDateString = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

// Calendar-day arithmetic at noon, so daylight saving changes cannot shift it.
export const addDays = (days, from = new Date()) => {
  const date = new Date(
    from.getFullYear(),
    from.getMonth(),
    from.getDate() + days,
    12,
  );
  return toDateString(date);
};

// "2026-11-14" -> "14 Nov 2026".
export function displayDate(value) {
  if (!value) return "No date selected";
  return new Date(value + "T12:00:00").toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

// "14 Nov 2026 · 09:00", or only the date when no time was planned.
export const displayWhen = (plan) =>
  displayDate(plan.date) + (plan.time ? " · " + plan.time : "");

// "upcoming" | "missed" | "completed" | "cancelled", from the stored status and
// the date alone. resolvePlans also looks at the inspections that took place.
export function planState(plan, today = toDateString()) {
  if (plan.status === "COMPLETED") return "completed";
  if (plan.status === "CANCELLED") return "cancelled";
  return plan.date < today ? "missed" : "upcoming";
}

// True for an upcoming visit planned for today whose time has passed. It is
// not missed yet (the inspector may still be on the way, or inspecting), but
// the pages mark it. It becomes missed tomorrow (see planState).
export function isTimePassed(plan, now = new Date()) {
  if (!plan?.time || plan.date !== toDateString(now)) return false;
  const current = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return plan.time < current;
}

// Whole days from today to the plan date (negative = in the past).
export function daysFromToday(date, today = toDateString()) {
  const a = new Date(today + "T12:00:00").getTime();
  const b = new Date(date + "T12:00:00").getTime();
  return Math.round((b - a) / DAY_MS);
}

export function describeWhen(date, today = toDateString()) {
  const days = daysFromToday(date, today);
  if (days === 0) return "today";
  if (days === 1) return "tomorrow";
  if (days === -1) return "yesterday";
  return days > 0 ? `in ${days} days` : `${-days} days ago`;
}

// Did `inspection` ({ id, iso }) take place after the visit was planned?
// knownInspectionIds = the school's inspections when the visit was planned.
// DHIS2 stores the inspection date without a time, so two inspections on one
// day have the same date: the ids tell them apart. Visits saved before the
// ids were stored compare the date with lastInspectionAt.
function isNewInspection(plan, inspection) {
  if (Array.isArray(plan.knownInspectionIds)) {
    return !plan.knownInspectionIds.includes(inspection.id);
  }
  return !plan.lastInspectionAt || inspection.iso > plan.lastInspectionAt;
}

const byDateTime = (a, b) =>
  (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? ""));

// Adds `state` to every plan. A planned visit is completed when the school got
// an inspection that did not exist when the visit was planned, also when the
// inspector came on another day than planned. One inspection completes one
// visit, the earliest planned one.
// inspectionsBySchool: Map of school id -> [{ id, iso }], oldest first.
export function resolvePlans(
  plans,
  inspectionsBySchool,
  today = toDateString(),
) {
  const used = new Set(plans.map((plan) => plan.eventId).filter(Boolean));
  const completedBy = new Map();
  const open = plans.filter((plan) => plan.status === "PLANNED");
  for (const plan of [...open].sort(byDateTime)) {
    const inspection = (inspectionsBySchool.get(plan.schoolId) ?? []).find(
      (item) =>
        !used.has(item.id) &&
        isNewInspection(plan, item),
    );
    if (inspection) {
      used.add(inspection.id);
      completedBy.set(plan.id, inspection);
    }
  }
  return plans.map((plan) => {
    const inspection = completedBy.get(plan.id);
    return inspection
      ? {
          ...plan,
          state: "completed",
          eventId: inspection.id,
          visited: inspection.iso.slice(0, 10),
        }
      : { ...plan, state: planState(plan, today) };
  });
}

// Upcoming: soonest first. Missed: longest overdue first. Completed: newest first.
export function groupPlans(plans, today = toDateString()) {
  const groups = { upcoming: [], missed: [], completed: [] };
  for (const plan of plans) {
    const state = plan.state ?? planState(plan, today);
    if (groups[state]) groups[state].push(plan);
  }
  groups.upcoming.sort(byDateTime);
  groups.missed.sort(byDateTime);
  groups.completed.sort((a, b) => byDateTime(b, a));
  return groups;
}

// Per school: its next upcoming visit and its longest-overdue missed visit.
// Expects plans with a `state` (see resolvePlans).
export function visitsBySchool(plans) {
  const { upcoming, missed } = groupPlans(plans);
  const visits = new Map();
  // The groups are sorted, so the first plan seen per school is the one to show.
  const remember = (kind, plan) => {
    const entry = visits.get(plan.schoolId) ?? { next: null, missed: null };
    if (!entry[kind]) visits.set(plan.schoolId, { ...entry, [kind]: plan });
  };
  upcoming.forEach((plan) => remember("next", plan));
  missed.forEach((plan) => remember("missed", plan));
  return visits;
}

// --- Storage: one JSON document in the user's data store
// (see "Visit plans" in inspection-api-overview.md).

const TYPE_CODES = { Routine: "ROUTINE", "Follow-up": "FOLLOW_UP" };
const TYPE_LABELS = { ROUTINE: "Routine", FOLLOW_UP: "Follow-up" };
const STATUSES = ["PLANNED", "COMPLETED", "CANCELLED"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const newPlanId = () =>
  "plan-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// A plan as the pages use it, from the form's fields.
// lastInspectionAt = the school's latest inspection when the visit was planned,
// knownInspectionIds = the ids of all its inspections then (see
// isNewInspection).
export function newPlan({
  schoolId,
  date,
  time,
  type,
  note,
  lastInspectionAt,
  knownInspectionIds,
}) {
  const now = new Date().toISOString();
  return {
    id: newPlanId(),
    schoolId,
    date,
    time: time ?? "",
    type,
    note: note ?? "",
    status: "PLANNED",
    lastInspectionAt: lastInspectionAt ?? null,
    knownInspectionIds: knownInspectionIds ?? [],
    rescheduleCount: 0,
    createdAt: now,
    updatedAt: now,
  };
}

export const toDocument = (plans) => ({
  version: 1,
  plans: plans.map((plan) => ({
    ...plan,
    type: TYPE_CODES[plan.type] ?? "ROUTINE",
  })),
});

// Reads a stored document. Entries without a school or a date cannot be shown
// and are left out; everything else is kept as it was saved.
export function fromDocument(document) {
  const stored = Array.isArray(document?.plans) ? document.plans : [];
  return stored
    .filter(
      (plan) =>
        plan &&
        typeof plan.id === "string" &&
        typeof plan.schoolId === "string" &&
        DATE.test(plan.date ?? ""),
    )
    .map((plan) => ({
      ...plan,
      time: plan.time ?? "",
      note: plan.note ?? "",
      type: TYPE_LABELS[plan.type] ?? "Routine",
      status: STATUSES.includes(plan.status) ? plan.status : "PLANNED",
      lastInspectionAt: plan.lastInspectionAt ?? null,
      // Missing in visits saved before the ids were stored.
      knownInspectionIds: Array.isArray(plan.knownInspectionIds)
        ? plan.knownInspectionIds
        : null,
      rescheduleCount: plan.rescheduleCount ?? 0,
    }));
}

// Wording for a failed save or load. error = what the data engine threw: its
// `type` tells a lost connection ("network") from a refusal ("access") and
// from any other answer of the server ("unknown", with the server's message).
export function explainProblem(error) {
  if (error?.type === "network") {
    return "No connection to DHIS2. Check your internet connection and try again.";
  }
  if (error?.type === "access") {
    return "DHIS2 did not accept this. You may have been logged out, or you do not have access.";
  }
  if (error?.type === "unknown") {
    const reason = String(error.details?.message ?? error.message);
    return `DHIS2 reported a problem: ${reason.replace(/[.\s]+$/, "")}. Try again in a moment.`;
  }
  return error?.message ?? "Something went wrong. Try again.";
}

const DAY_MS = 24 * 60 * 60 * 1000;

const pad = (n) => String(n).padStart(2, "0");

export const toDateString = (date = new Date()) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const addDays = (days, from = new Date()) => {
  const date = new Date(
    from.getFullYear(),
    from.getMonth(),
    from.getDate() + days,
    12,
  );
  return toDateString(date);
};

export function displayDate(value) {
  if (!value) return "No date selected";
  return new Date(value + "T12:00:00").toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export const displayWhen = (plan) =>
  displayDate(plan.date) + (plan.time ? " · " + plan.time : "");

export function planState(plan, today = toDateString()) {
  if (plan.status === "COMPLETED") return "completed";
  if (plan.status === "CANCELLED") return "cancelled";
  return plan.date < today ? "missed" : "upcoming";
}

export function isTimePassed(plan, now = new Date()) {
  if (!plan?.time || plan.date !== toDateString(now)) return false;
  const current = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return plan.time < current;
}

export function daysFromToday(date, today = toDateString()) {
  const a = new Date(today + "T12:00:00").getTime();
  const b = new Date(date + "T12:00:00").getTime();
  return Math.round((b - a) / DAY_MS);
}

export function describeWhen(date, today = toDateString()) {
  const days = daysFromToday(date, today);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days === -1) return "Yesterday";
  return days > 0 ? `In ${days} days` : `${-days} days ago`;
}

function isNewInspection(plan, inspection) {
  if (Array.isArray(plan.knownInspectionIds)) {
    return !plan.knownInspectionIds.includes(inspection.id);
  }
  return !plan.lastInspectionAt || inspection.iso > plan.lastInspectionAt;
}

const byDateTime = (a, b) =>
  (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? ""));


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

export function visitsBySchool(plans) {
  const { upcoming, missed } = groupPlans(plans);
  const visits = new Map();
  const remember = (kind, plan) => {
    const entry = visits.get(plan.schoolId) ?? { next: null, missed: null };
    if (!entry[kind]) visits.set(plan.schoolId, { ...entry, [kind]: plan });
  };
  upcoming.forEach((plan) => remember("next", plan));
  missed.forEach((plan) => remember("missed", plan));
  return visits;
}


// Upcoming visits to other schools on the same day: { sameTime, visits }.
// `visits` holds the visits at the same time when there are any (both need a
// time), otherwise every visit that day.
export function clashingVisits(plans, { schoolId, date, time }) {
  const sameDay = plans.filter(
    (plan) =>
      plan.state === "upcoming" &&
      plan.date === date &&
      plan.schoolId !== schoolId,
  );
  const sameTime = sameDay.filter((plan) => time && plan.time === time);
  return sameTime.length
    ? { sameTime: true, visits: sameTime }
    : { sameTime: false, visits: sameDay };
}

const TYPE_CODES = { Routine: "ROUTINE", "Follow-up": "FOLLOW_UP" };
const TYPE_LABELS = { ROUTINE: "Routine", FOLLOW_UP: "Follow-up" };
const STATUSES = ["PLANNED", "COMPLETED", "CANCELLED"];
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const newPlanId = () =>
  "plan-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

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
      knownInspectionIds: Array.isArray(plan.knownInspectionIds)
        ? plan.knownInspectionIds
        : null,
      rescheduleCount: plan.rescheduleCount ?? 0,
    }));
}

// The HTTP status of a failed DHIS2 request, or null. The App Runtime gives it
// in the answer from DHIS2 (details.httpStatusCode); without an answer body it
// only leaves "Unauthorized" / "Forbidden" or "(404)" in the message.
export function statusOf(error) {
  const code = Number(error?.details?.httpStatusCode);
  if (Number.isFinite(code)) return code;
  if (error?.message === "Unauthorized") return 401;
  if (error?.message === "Forbidden") return 403;
  const match = /\((\d{3})\)\s*$/.exec(error?.message ?? "");
  return match ? Number(match[1]) : null;
}

const withoutEndPunctuation = (text) => String(text).replace(/[.\s]+$/, "");

// A message for the user from an error of the App Runtime: what happened and
// what to do about it. Other errors keep their own message.
export function explainProblem(error) {
  if (error?.type === "network") {
    return "No connection to DHIS2. Check your internet connection and try again.";
  }
  const status = statusOf(error);
  const reason = error?.details?.message ?? error?.message;
  if (status === 401) {
    return "Your session in DHIS2 has ended. Log in to DHIS2 again, then try again.";
  }
  if (status === 403) {
    return "You do not have access to this in DHIS2. Ask an administrator if you need it.";
  }
  // What DHIS2 itself said, when it said something.
  const said = error?.details?.message
    ? ` (${withoutEndPunctuation(error.details.message)})`
    : "";
  if (status === 404) {
    return `DHIS2 could not find what the app asked for${said}. Reload the app, and ask an administrator if it keeps happening.`;
  }
  if (status === 409) {
    return `DHIS2 did not accept this because of a conflict${said}. Check the values and try again.`;
  }
  if (status >= 500) {
    return "DHIS2 had a problem on the server. Try again in a moment.";
  }
  if (error?.type === "access") {
    return "DHIS2 did not accept this. You may have been logged out, or you do not have access.";
  }
  if (error?.type === "unknown") {
    return `DHIS2 reported a problem: ${withoutEndPunctuation(reason)}. Try again in a moment.`;
  }
  return error?.message ?? "Something went wrong. Try again.";
}

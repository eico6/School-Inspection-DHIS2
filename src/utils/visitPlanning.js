import { bySchoolPriority } from "./schoolPriority";
import { followUpDeadline } from "./inspection";
import {
  addDays,
  describeWhen,
  displayDate,
  displayWhen,
  resolvePlans,
  toDateString,
  visitsBySchool,
} from "./plans";

// `help` says which schools have this reason, `sorted` how they are ordered
// among themselves (see `order` in visitNeed).
export const REASONS = [
  {
    id: "missed",
    label: "Missed visit",
    help: "A planned visit did not happen",
    sorted: "The visit that was missed longest ago comes first.",
  },
  {
    id: "planned",
    label: "Visit planned",
    help: "A visit is in the inspection plan",
    sorted: "The soonest visit comes first.",
  },
  {
    id: "followUp",
    label: "Follow-up",
    help: "Inspected in the last 6 months, with points to follow up",
    sorted: "The follow-up that has to happen soonest comes first.",
  },
  {
    id: "never",
    label: "Never inspected",
    help: "No inspection on record",
    sorted: "New schools come first, then the others by name.",
  },
  {
    id: "routine",
    label: "Routine",
    help: "Inspected more than 6 months ago",
    sorted: "The school that was inspected longest ago comes first.",
  },
  {
    id: "upToDate",
    label: "Up to date",
    help: "Inspected in the last 6 months, nothing to follow up",
    sorted:
      "The school that is due for a routine inspection soonest comes first.",
  },
  {
    id: "closed",
    label: "Closed",
    help: "Registered as closed",
    sorted: "Sorted by name.",
  },
];

const RANK = Object.fromEntries(
  REASONS.map((reason, index) => [reason.id, index]),
);

export const reasonLabel = (id) =>
  REASONS.find((reason) => reason.id === id)?.label ?? id;

const asDate = (day) => new Date(day + "T12:00:00");

// A school that opened less than three years ago counts as new.
const NEW_SCHOOL_DAYS = 3 * 365;

export const isNewSchool = (school, today = toDateString()) =>
  Boolean(school.opened) &&
  school.opened >= addDays(-NEW_SCHOOL_DAYS, asDate(today));

// A closing date in the future means the school is still open today.
export const isClosed = (school, today = toDateString()) =>
  Boolean(school.closed) && school.closed <= today;

const monthYear = (day) =>
  asDate(day).toLocaleDateString("en-GB", { month: "short", year: "numeric" });

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Why (and how urgently) a school needs a visit.
// missedVisit = a planned visit to this school whose date passed, if any.
// nextVisit = the next upcoming planned visit to this school, if any.
// Returns { reason, detail, note, order }: `detail` and `note` explain the
// reason to the inspector, `order` sorts schools that share a reason.
export function visitNeed(
  school,
  missedVisit = null,
  today = toDateString(),
  nextVisit = null,
) {
  if (isClosed(school, today)) {
    return {
      reason: "closed",
      detail: "Closed since " + displayDate(school.closed),
      order: "",
    };
  }
  // A visit the inspector already promised comes before everything else.
  if (missedVisit) {
    return {
      reason: "missed",
      detail: "Was planned for " + displayDate(missedVisit.date),
      note: "Reschedule or remove it",
      order: missedVisit.date, // longest overdue first
    };
  }
  // Then the visits already in the plan, so a planned school does not look
  // as if it needs nothing.
  if (nextVisit) {
    return {
      reason: "planned",
      detail: nextVisit.type + " planned",
      note: `${displayWhen(nextVisit)} (${describeWhen(nextVisit.date, today)})`,
      order: nextVisit.date + (nextVisit.time ?? ""), // soonest first
    };
  }
  if (!school.lastIso) {
    const isNew = isNewSchool(school, today);
    return {
      reason: "never",
      detail: isNew
        ? "New school, opened " + monthYear(school.opened)
        : "No inspection on record",
      order: isNew ? "0" : "1", // new schools first
    };
  }
  const deadline = followUpDeadline(school.lastIso);
  if (today > deadline) {
    return {
      reason: "routine",
      detail: "Last inspected " + school.ago,
      order: school.lastIso, // longest ago first
    };
  }
  // Inside the follow-up window. A follow-up is only due when the last
  // inspection left something to check.
  const points = school.points.length + school.openRecommendations;
  if (points === 0) {
    return {
      reason: "upToDate",
      detail: "Nothing to follow up",
      note:
        "Routine inspection from " + displayDate(addDays(1, asDate(deadline))),
      order: deadline,
    };
  }
  return {
    reason: "followUp",
    detail: count(points, "point", "points") + " to follow up",
    note: `Follow up by ${displayDate(deadline)} (${describeWhen(deadline, today)})`,
    order: deadline, // the window that closes first comes first
  };
}

export function byVisitPriority(a, b) {
  return (
    RANK[a.need.reason] - RANK[b.need.reason] ||
    a.need.order.localeCompare(b.need.order) ||
    a.name.localeCompare(b.name)
  );
}

// Combines the schools with the visit plan: what happened to each planned
// visit, and for each school its planned visit and its reason to visit.
// Returns { schools (highest priority first), plans (with `state`) }.
export function buildPlanner(schools, storedPlans, today = toDateString()) {
  const inspections = new Map(
    schools.map((school) => [school.id, school.inspections]),
  );
  // A visit to a school that is no longer assigned to the inspector cannot be
  // shown. It stays saved, and comes back if the school is assigned again.
  const plans = resolvePlans(
    storedPlans.filter((plan) => inspections.has(plan.schoolId)),
    inspections,
    today,
  );
  const visits = visitsBySchool(plans);
  const rows = schools.map((school) => {
    const { next = null, missed = null } = visits.get(school.id) ?? {};
    return {
      ...school,
      nextVisit: next,
      // The visit the inspector has to deal with: the missed one, until the
      // school is planned again.
      missedVisit: next ? null : missed,
      need: visitNeed(school, next ? null : missed, today, next),
    };
  });
  return { schools: rows.sort(byVisitPriority), plans };
}

// Sort the dashboard table by inspection priority, name, or date.
// "last" ascending puts the longest wait first: never inspected, then the
// oldest inspection. Schools that are equal stay A to Z.
const byName = (a, b) => a.name.localeCompare(b.name);
// Missed visits (past dates) come before planned ones; schools without a visit
// come last.
export const visitKey = (school) => {
  const visit = school.nextVisit ?? school.missedVisit;
  return visit ? visit.date + (visit.time ?? "") : "~";
};
const COMPARE = {
  next: (a, b) => visitKey(a).localeCompare(visitKey(b)) || byName(a, b),
  priority: bySchoolPriority,
  school: byName,
  last: (a, b) =>
    (a.lastIso ?? "").localeCompare(b.lastIso ?? "") || byName(a, b),
};

export function sortSchools(schools, { key, direction }) {
  const compare = COMPARE[key] ?? bySchoolPriority;
  const sign = direction === "desc" ? -1 : 1;
  return [...schools].sort((a, b) => sign * compare(a, b));
}

// { all: 537, never: 533, ... } with every reason present.
export function countReasons(schools) {
  const counts = { all: schools.length };
  for (const reason of REASONS) counts[reason.id] = 0;
  for (const school of schools) counts[school.need.reason] += 1;
  return counts;
}

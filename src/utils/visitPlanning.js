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

const NEW_SCHOOL_DAYS = 3 * 365;

export const isNewSchool = (school, today = toDateString()) =>
  Boolean(school.opened) &&
  school.opened >= addDays(-NEW_SCHOOL_DAYS, asDate(today));

export const isClosed = (school, today = toDateString()) =>
  Boolean(school.closed) && school.closed <= today;

const monthYear = (day) =>
  asDate(day).toLocaleDateString("en-GB", { month: "short", year: "numeric" });

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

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
  if (missedVisit) {
    return {
      reason: "missed",
      detail: "Was planned for " + displayDate(missedVisit.date),
      note: "Reschedule or remove it",
      order: missedVisit.date,
    };
  }
  if (nextVisit) {
    return {
      reason: "planned",
      detail: nextVisit.type + " planned",
      note: `${displayWhen(nextVisit)} (${describeWhen(nextVisit.date, today)})`,
      order: nextVisit.date + (nextVisit.time ?? ""),
    };
  }
  if (!school.lastIso) {
    const isNew = isNewSchool(school, today);
    return {
      reason: "never",
      detail: isNew
        ? "New school, opened " + monthYear(school.opened)
        : "No inspection on record",
      order: isNew ? "0" : "1",
    };
  }
  const deadline = followUpDeadline(school.lastIso);
  if (today > deadline) {
    return {
      reason: "routine",
      detail: "Last inspected " + school.ago,
      order: school.lastIso,
    };
  }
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
    order: deadline,
  };
}

export function byVisitPriority(a, b) {
  return (
    RANK[a.need.reason] - RANK[b.need.reason] ||
    a.need.order.localeCompare(b.need.order) ||
    a.name.localeCompare(b.name)
  );
}

export function buildPlanner(schools, storedPlans, today = toDateString()) {
  const inspections = new Map(
    schools.map((school) => [school.id, school.inspections]),
  );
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
      missedVisit: next ? null : missed,
      need: visitNeed(school, next ? null : missed, today, next),
    };
  });
  return { schools: rows.sort(byVisitPriority), plans };
}

const byName = (a, b) => a.name.localeCompare(b.name);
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

export function countReasons(schools) {
  const counts = { all: schools.length };
  for (const reason of REASONS) counts[reason.id] = 0;
  for (const school of schools) counts[school.need.reason] += 1;
  return counts;
}

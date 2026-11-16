// Visit plans. Dates are "YYYY-MM-DD" strings, so they compare as text.
// A plan's stored status is PLANNED, COMPLETED or CANCELLED. "Missed" is not
// stored: it is a PLANNED visit whose date has passed.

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

// "upcoming" | "missed" | "completed" | "cancelled"
export function planState(plan, today = toDateString()) {
  if (plan.status === "COMPLETED") return "completed";
  if (plan.status === "CANCELLED") return "cancelled";
  return plan.date < today ? "missed" : "upcoming";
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

const byDateTime = (a, b) =>
  (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? ""));

// Upcoming: soonest first. Missed: longest overdue first. Completed: newest first.
export function groupPlans(plans, today = toDateString()) {
  const groups = { upcoming: [], missed: [], completed: [] };
  for (const plan of plans) {
    const state = planState(plan, today);
    if (groups[state]) groups[state].push(plan);
  }
  groups.upcoming.sort(byDateTime);
  groups.missed.sort(byDateTime);
  groups.completed.sort((a, b) => byDateTime(b, a));
  return groups;
}
export function nextPlanBySchool(plans, today = toDateString()) {
  const groups = groupPlans(plans, today);
  const result = new Map();
  for (const state of ["missed", "upcoming"]) {
    for (const plan of groups[state].slice().reverse()) {
      result.set(plan.schoolId, { plan, state });
    }
  }
  return result;
}
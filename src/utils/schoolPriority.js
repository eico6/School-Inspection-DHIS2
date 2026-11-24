import {
  daysSince,
  formatDate,
  FOLLOW_UP_WINDOW_DAYS,
  followUpDeadline,
  valuesOf,
} from "./inspection";

const OVERDUE_DAYS = 365;
const RANK = { High: 0, Medium: 1, Low: 2 };

const poorCondition = (value) => [1, 2].includes(Number(value));
const answered = (value) => value != null && value !== "";

// A facility with a yes/no (or count) question and a condition rating:
// returns the reason to show, or null when there is no problem.
const facilityIssue = (missing, condition, name) => {
  if (missing) return "No " + name.toLowerCase();
  if (poorCondition(condition)) return name + " in poor condition";
  return null;
};

// The priority of a school and the reasons for it, in words an inspector
// uses: { level: "High" | "Medium" | "Low", reasons: [string] }.
//
// A problem found in an inspection is not High for ever: a follow-up has to
// happen within 6 months of the inspection.
//   High:   never inspected, or the last inspection is over a year old, or a
//           health problem was found and the 6 months passed without a new
//           inspection (it was not followed up in time; after 6 months only
//           a routine inspection is possible).
//   Medium: a health problem is still inside its 6 months (a follow-up is
//           due), or over 6 months since the last inspection, or a lesser
//           problem (no anti-bullying policy, electricity, computer lab,
//           classrooms that are not clean and secure).
//   Low:    inspected within 6 months and nothing found.
// A health problem is no handwashing, toilets or clean water, or one of them
// in poor condition.
//
// ids: { question code: question id } of the form (idsByCode); the answers of
// an inspection are stored by id. rules: the priorityRules of the app settings,
// which name the questions each rule reads (by code). What counts as a problem
// is decided here.
export function schoolPriority(inspection, ids = {}, rules = {}) {
  if (!inspection) {
    return { level: "High", reasons: ["The school has never been inspected"] };
  }

  const age = daysSince(inspection.occurredAt);
  const last = "Last inspected on " + formatDate(inspection.occurredAt);
  const deadline = formatDate(followUpDeadline(inspection.occurredAt));
  const values = valuesOf(inspection);
  const answer = (code) => values[ids[code]];
  // A facility: missing (No, or a count of 0) or in poor condition.
  const facility = (rule) =>
    facilityIssue(
      rule.count
        ? answer(rule.count) === "0"
        : answer(rule.available) === "false",
      answer(rule.condition),
      rule.label,
    );

  const healthProblems = (rules.high ?? []).map(facility).filter(Boolean);
  const windowPassed = age > FOLLOW_UP_WINDOW_DAYS;

  if (age > OVERDUE_DAYS) {
    return {
      level: "High",
      reasons: [last + ", over a year ago", ...healthProblems],
    };
  }
  if (healthProblems.length && windowPassed) {
    return {
      level: "High",
      reasons: [
        ...healthProblems,
        "Not followed up within 6 months (the follow-up window closed on " +
          deadline +
          "). A routine inspection is needed",
      ],
    };
  }

  const { policy, classroomShare } = rules;
  const classrooms = classroomShare && answer(classroomShare.total);
  const secureClassrooms = classroomShare && answer(classroomShare.clean);
  const medium = [
    ...healthProblems,
    healthProblems.length > 0 && "Follow-up due by " + deadline,
    windowPassed && last + ", over 6 months ago",
    policy && answer(policy.available) === "false" && policy.label,
    ...(rules.medium ?? []).map(facility),
    answered(classrooms) &&
      answered(secureClassrooms) &&
      Number(secureClassrooms) < Number(classrooms) &&
      "Only " +
        secureClassrooms +
        " of " +
        classrooms +
        " classrooms are clean and secure",
  ].filter(Boolean);
  if (medium.length) return { level: "Medium", reasons: medium };

  return {
    level: "Low",
    reasons: [
      last + ", within the last 6 months",
      "No problems found in the last inspection",
    ],
  };
}

export function bySchoolPriority(a, b) {
  return (
    RANK[a.priority] - RANK[b.priority] ||
    (a.lastIso ?? "").localeCompare(b.lastIso ?? "") ||
    a.name.localeCompare(b.name)
  );
}

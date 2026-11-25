import { isOpenRecommendation } from "./recommendations";
import {
  daysSince,
  formatDate,
  FOLLOW_UP_WINDOW_DAYS,
  followUpDeadline,
  valuesOf,
} from "./inspection";

const OVERDUE_DAYS = 365;
// How many lesser problems it takes to make a school Medium.
const LESSER_FOR_MEDIUM = 2;
// How many basic needs missing at once make a school High.
const SEVERAL_BASIC_NEEDS = 2;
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
// A school's priority: { level: "High" | "Medium" | "Low", reasons, healthProblem }.
// Reasons list what decides the level first, then the problems found.
// Follow-ups are due within 6 months of an inspection.
//   High:   never inspected, last one a year ago or more, a health problem overdue
//           for follow-up or still there after one, or a recommendation open 6+ months.
//   Medium: a follow-up due, over 6 months since the last inspection, or a lesser
//           problem (anti-bullying policy, electricity, computer lab, classrooms).
//   Low:    inspected within 6 months, nothing found.
// Health problem: handwashing, toilets or clean water missing or in poor condition.
//
// ids: { questionCode: questionId }; rules: settings priorityRules (by code);
// type: last inspection's type; recommendations: with status and source date;
// previous: the inspection before the last (or null).
export function schoolPriority(
  inspection,
  ids = {},
  rules = {},
  { recommendations = [] } = {},
) {
  if (!inspection) {
    return {
      level: "High",
      reasons: ["The school has never been inspected"],
      healthProblem: false,
    };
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
  const hasHealthProblem = healthProblems.length > 0;
  const windowPassed = age > FOLLOW_UP_WINDOW_DAYS;
  // Recommendations still open although 6 months have passed since the
  // inspection they came from (oldest first).
  const staleRecommendations = recommendations
    .filter(
      (item) =>
        isOpenRecommendation(item) &&
        daysSince(item.occurredAt) > FOLLOW_UP_WINDOW_DAYS,
    )
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  const stale = staleRecommendations.length;

  const high = [
    age >= OVERDUE_DAYS && last + ", a year ago or more",
    healthProblems.length >= SEVERAL_BASIC_NEEDS &&
      "Several basic needs are not met at the same time",
    hasHealthProblem &&
      windowPassed &&
      "Not followed up within 6 months (the follow-up window closed on " +
        deadline +
        "). A routine inspection is needed",
    stale > 0 &&
      (stale === 1
        ? "A recommendation from "
        : stale + " recommendations are still open, the oldest from ") +
        formatDate(staleRecommendations[0].occurredAt) +
        (stale === 1 ? " is still open" : ""),
  ].filter(Boolean);
  if (high.length) {
    return {
      level: "High",
      reasons: [...high, ...healthProblems],
      healthProblem: hasHealthProblem,
    };
  }

  const { policy, classroomShare } = rules;
  const classrooms = classroomShare && answer(classroomShare.total);
  const secureClassrooms = classroomShare && answer(classroomShare.clean);
  // Lesser problems: no anti-bullying policy, electricity or computer lab
  // missing or poor, classrooms that are not all clean and secure. They count
  // for less: LESSER_FOR_MEDIUM or more make a school Medium, one is listed as
  // a minor point.
  const lesser = [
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
  const deciding = [
    hasHealthProblem && "Follow-up due by " + deadline,
    ...healthProblems,
    windowPassed && last + ", over 6 months ago",
  ].filter(Boolean);
  if (deciding.length > 0 || lesser.length >= LESSER_FOR_MEDIUM) {
    return {
      level: "Medium",
      reasons: [...deciding, ...lesser],
      healthProblem: hasHealthProblem,
    };
  }

  return {
    level: "Low",
    reasons: [
      last + ", within the last 6 months",
      ...(lesser.length > 0
        ? lesser.map((reason) => "Minor point: " + reason)
        : ["No problems found in the last inspection"]),
    ],
    healthProblem: false,
  };
}

export function bySchoolPriority(a, b) {
  return (
    RANK[a.priority] - RANK[b.priority] ||
    Number(b.healthProblem) - Number(a.healthProblem) ||
    (a.lastIso ?? "").localeCompare(b.lastIso ?? "") ||
    a.name.localeCompare(b.name)
  );
}

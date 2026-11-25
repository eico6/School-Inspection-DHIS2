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

// The priority of a school and the reasons for it, in words an inspector
// uses: { level: "High" | "Medium" | "Low", reasons: [string],
// healthProblem: boolean }. The reasons start with what decides the level (a
// follow-up due or overdue, or the age), then the problems found.
//
// The idea: a problem found in an inspection starts as "follow-up due"
// (Medium), and becomes High if nobody follows up within the 6 months.
//   High:   never inspected, or the last inspection is over a year old, or a
//           health problem was found and the 6 months passed without a new
//           inspection (after 6 months only a routine inspection is
//           possible), or a recommendation is still open 6 months after the
//           inspection it came from, or two or more basic needs are missing
//           at once.
//   Medium: a health problem still inside its 6 months (a follow-up is due),
//           or over 6 months since the last inspection, or two or more lesser
//           problems (no anti-bullying policy, electricity, computer lab,
//           classrooms that are not clean and secure).
//   Low:    inspected within 6 months and nothing found, or only one lesser
//           problem (listed as a minor point).
// A health problem (a basic need) is no handwashing, toilets or clean water,
// or one of them in poor condition (rated Inadequate or Needs improvement).
//
// ids: { question code: question id } of the form (idsByCode); the answers of
// an inspection are stored by id. rules: the priorityRules of the app settings,
// which name the questions each rule reads (by code). What counts as a problem
// is decided here. recommendations: the school's recommendations, with their
// status and the date of the inspection they came from.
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
    age > OVERDUE_DAYS && last + ", over a year ago",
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

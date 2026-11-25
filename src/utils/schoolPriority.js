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
// A problem found in an inspection is not High for ever: a follow-up has to
// happen within 6 months of the inspection.
//   High:   never inspected, or the last inspection is over a year old, or a
//           health problem was found and the 6 months passed without a new
//           inspection (it was not followed up in time; after 6 months only
//           a routine inspection is possible), or a health problem is still
//           there after a follow-up inspection (it was also found in the
//           inspection before), or a recommendation is still
//           open 6 months after the inspection it came from.
//   Medium: a health problem is still inside its 6 months (a follow-up is
//           due), or over 6 months since the last inspection, or two or more
//           lesser problems (no anti-bullying policy, electricity, computer
//           lab, classrooms that are not clean and secure).
//   Low:    inspected within 6 months and nothing found, or only one lesser
//           problem (listed as a minor point).
// A health problem is no handwashing, toilets or clean water, or one of them
// in poor condition.
//
// ids: { question code: question id } of the form (idsByCode); the answers of
// an inspection are stored by id. rules: the priorityRules of the app settings,
// which name the questions each rule reads (by code). What counts as a problem
// is decided here. type: the type of the last inspection ("Routine" or
// "Follow-up"); recommendations: the school's recommendations, with their
// status and the date of the inspection they came from; previous: the
// inspection before the last one (or null).
export function schoolPriority(
  inspection,
  ids = {},
  rules = {},
  { type = null, recommendations = [], previous = null } = {},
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
  const facilityIn = (get, rule) =>
    facilityIssue(
      rule.count ? get(rule.count) === "0" : get(rule.available) === "false",
      get(rule.condition),
      rule.label,
    );
  const facility = (rule) => facilityIn(answer, rule);

  const healthProblems = (rules.high ?? []).map(facility).filter(Boolean);
  // The health problems (by facility) that were already in the inspection
  // before this one. A problem there and still there after a follow-up is not
  // fixed.
  const earlierValues = previous ? valuesOf(previous) : {};
  const stillProblems = (rules.high ?? []).filter(
    (rule) =>
      previous &&
      facility(rule) &&
      facilityIn((code) => earlierValues[ids[code]], rule),
  );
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
    type === "Follow-up" &&
      stillProblems.length > 0 &&
      "Not fixed after the follow-up inspection: " +
        stillProblems.map((rule) => rule.label.toLowerCase()).join(", "),
    healthProblems.length > 0 &&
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
      healthProblem: healthProblems.length > 0,
    };
  }

  const { policy, classroomShare } = rules;
  const classrooms = classroomShare && answer(classroomShare.total);
  const secureClassrooms = classroomShare && answer(classroomShare.clean);
  // Lesser problems: no anti-bullying policy, electricity or computer lab
  // missing or poor, classrooms that are not all clean and secure. They count
  // for less: one alone does not make a school Medium (it is listed as a minor
  // point), LESSER_FOR_MEDIUM or more do.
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
  const healthProblem = healthProblems.length > 0;
  const deciding = [
    healthProblem && "Follow-up due by " + deadline,
    ...healthProblems,
    windowPassed && last + ", over 6 months ago",
  ].filter(Boolean);
  if (deciding.length > 0 || lesser.length >= LESSER_FOR_MEDIUM) {
    return {
      level: "Medium",
      reasons: [...deciding, ...lesser],
      healthProblem,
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

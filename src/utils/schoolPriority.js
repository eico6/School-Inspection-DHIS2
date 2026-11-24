import { QUESTION } from "../constants";
import {
  daysSince,
  formatDate,
  FOLLOW_UP_WINDOW_DAYS,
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
// Only the reasons that decide the level are listed.
export function schoolPriority(inspection) {
  if (!inspection) {
    return { level: "High", reasons: ["The school has never been inspected"] };
  }

  const age = daysSince(inspection.occurredAt);
  const last = "Last inspected on " + formatDate(inspection.occurredAt);
  const answers = valuesOf(inspection);

  const high = [
    age > OVERDUE_DAYS && last + ", over a year ago",
    facilityIssue(
      answers[QUESTION.handwashing] === "false",
      answers[QUESTION.handwashingCondition],
      "Handwashing facility",
    ),
    facilityIssue(
      answers[QUESTION.toilets] === "0",
      answers[QUESTION.toiletsCondition],
      "Toilets",
    ),
    facilityIssue(
      answers[QUESTION.cleanWater] === "false",
      answers[QUESTION.cleanWaterCondition],
      "Clean water",
    ),
  ].filter(Boolean);
  if (high.length) return { level: "High", reasons: high };

  const classrooms = answers[QUESTION.classrooms];
  const secureClassrooms = answers[QUESTION.cleanClassrooms];
  const medium = [
    age > FOLLOW_UP_WINDOW_DAYS && last + ", over 6 months ago",
    answers[QUESTION.antiBullying] === "false" && "No anti-bullying policy",
    facilityIssue(
      answers[QUESTION.electricity] === "false",
      answers[QUESTION.electricityCondition],
      "Electricity",
    ),
    facilityIssue(
      answers[QUESTION.computerLab] === "false",
      answers[QUESTION.computerLabCondition],
      "Computer lab",
    ),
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

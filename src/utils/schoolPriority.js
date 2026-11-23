import {
  daysSince,
  formatDate,
  FOLLOW_UP_WINDOW_DAYS,
  valuesOf,
} from "./inspection";

const OVERDUE_DAYS = 183;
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
      answers.n9KwS4rY2HC === "false",
      answers.ie3bFiVatHT,
      "Handwashing facility",
    ),
    facilityIssue(
      answers.I13NTyLrHBm === "0",
      answers.IVFiIObhvFO,
      "Toilets",
    ),
    facilityIssue(
      answers.I5QJq5pVF4N === "false",
      answers.SGbTS4E9ou3,
      "Clean water",
    ),
  ].filter(Boolean);
  if (high.length) return { level: "High", reasons: high };

  const classrooms = answers.ya5SyA5hej4;
  const secureClassrooms = answers.XIgpDhDC4Ol;
  const medium = [
    age > FOLLOW_UP_WINDOW_DAYS && last + ", over 6 months ago",
    answers.nKaKsAC77ZF === "false" && "No anti-bullying policy",
    facilityIssue(
      answers.StSl5ec9ROz === "false",
      answers.MH2eDd7qWxR,
      "Electricity",
    ),
    facilityIssue(
      answers.Nvp4hIbXrzF === "false",
      answers.gzhjCMe7OyS,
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

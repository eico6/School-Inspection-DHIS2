import { daysSince, FOLLOW_UP_WINDOW_DAYS, valuesOf } from "./inspection";

const OVERDUE_DAYS = 365;
const RANK = { High: 0, Medium: 1, Low: 2 };

const poorCondition = (value) => [1, 2].includes(Number(value));
const answered = (value) => value != null && value !== "";

export function schoolPriority(inspection) {
  if (!inspection) return "High";

  const age = daysSince(inspection.occurredAt);
  const answers = valuesOf(inspection);
  const handwashingIssue =
    answers.n9KwS4rY2HC === "false" || poorCondition(answers.ie3bFiVatHT);
  const toiletIssue =
    answers.I13NTyLrHBm === "0" || poorCondition(answers.IVFiIObhvFO);
  const waterIssue =
    answers.I5QJq5pVF4N === "false" || poorCondition(answers.SGbTS4E9ou3);

  if (age > OVERDUE_DAYS || handwashingIssue || toiletIssue || waterIssue) {
    return "High";
  }

  const electricityIssue =
    answers.StSl5ec9ROz === "false" || poorCondition(answers.MH2eDd7qWxR);
  const computerLabIssue =
    answers.Nvp4hIbXrzF === "false" || poorCondition(answers.gzhjCMe7OyS);
  const classrooms = answers.ya5SyA5hej4;
  const secureClassrooms = answers.XIgpDhDC4Ol;
  const classroomIssue =
    answered(classrooms) &&
    answered(secureClassrooms) &&
    Number(secureClassrooms) < Number(classrooms);

  if (
    age > FOLLOW_UP_WINDOW_DAYS ||
    answers.nKaKsAC77ZF === "false" ||
    electricityIssue ||
    computerLabIssue ||
    classroomIssue
  ) {
    return "Medium";
  }

  return "Low";
}

export function bySchoolPriority(a, b) {
  return (
    RANK[a.priority] - RANK[b.priority] ||
    (a.lastIso ?? "").localeCompare(b.lastIso ?? "") ||
    a.name.localeCompare(b.name)
  );
}

// Answers the inspector should check before going on: unusually high, much
// changed since the last inspection, or different from the school census.
// Warnings never block; answers that are not possible are errors instead
// (answerProblem in form.js).
import { censusDifference } from "./census";
import { formatAnswer, isAnswered, visibleFields } from "./form";

// A number must change by at least this much before it is pointed out, so that
// 1 → 2 (+100 %) is not.
const MIN_CHANGE = 3;

// How a number changed since the last inspection, or null when it is close
// enough. field.maxChange is a share (classrooms: 0.25); without it, more
// than double or less than half.
function numberChange(field, number, previous) {
  if (!isAnswered(previous)) return null;
  const last = Number(previous);
  if (!Number.isFinite(last) || Math.abs(number - last) < MIN_CHANGE) {
    return null;
  }
  const share = field.maxChange;
  const higher = share ? number >= last * (1 + share) : number > last * 2;
  const lower = share ? number <= last * (1 - share) : number < last / 2;
  if (!higher && !lower) return null;
  return (
    "Much " +
    (higher ? "higher" : "lower") +
    " than last time (" +
    last +
    " → " +
    number +
    ")"
  );
}

// [{ level, text }] for one answer. level "warning": check the answer;
// "note": a Yes/No answer changed since last time, which may well be right.
// previous: the answer at the last inspection. census: { year, value }.
export function answerWarnings(field, answer, { previous, census } = {}) {
  if (!isAnswered(answer)) return [];
  const warnings = [];
  if (field.kind === "number") {
    const number = Number(answer);
    // Not a number or above the maximum: shown as an error instead.
    if (!Number.isFinite(number)) return [];
    if (field.max !== undefined && number > field.max) return [];
    if (field.warnAbove !== undefined && number > field.warnAbove) {
      warnings.push({
        level: "warning",
        text: "Higher than usual for a school (over " + field.warnAbove + ")",
      });
    }
    const change = numberChange(field, number, previous);
    if (change) warnings.push({ level: "warning", text: change });
  } else if (
    field.kind === "boolean" &&
    isAnswered(previous) &&
    previous !== answer
  ) {
    warnings.push({
      level: "note",
      text:
        "Changed since last time (" +
        formatAnswer(field, previous) +
        " → " +
        formatAnswer(field, answer) +
        ")",
    });
  }
  const fromCensus = censusDifference(field, answer, census);
  if (fromCensus) warnings.push({ level: "warning", text: fromCensus });
  return warnings;
}

// Number answers above the usual (field.warnAbove) in a whole inspection:
// [{ id, label, note }], for the review.
export function unusualAnswers(form, answers) {
  return (form?.sections ?? []).flatMap((section) =>
    visibleFields(section, answers)
      .filter(
        (field) =>
          field.warnAbove !== undefined &&
          isAnswered(answers[field.id]) &&
          Number(answers[field.id]) > field.warnAbove &&
          !(field.max !== undefined && Number(answers[field.id]) > field.max),
      )
      .map((field) => ({
        id: field.id,
        label: field.label,
        note: answers[field.id] + ", usually at most " + field.warnAbove,
      })),
  );
}

import { censusDifference } from "./census";
import { formatAnswer, isAnswered, visibleFields } from "./form";

const MIN_CHANGE = 3;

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

export function answerWarnings(field, answer, { previous, census } = {}) {
  if (!isAnswered(answer)) return [];
  const warnings = [];
  if (field.kind === "number") {
    const number = Number(answer);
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

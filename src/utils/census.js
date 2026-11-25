import { isAnswered } from "./form";

// A number that differs from the census by at least this share (and by at
// least MIN_DIFFERENCE) is pointed out on the review.
const SHARE = 0.25;
const MIN_DIFFERENCE = 2;

// Maps census values (by code) to question ids via the settings pairs.
// Returns { [questionId]: { year, value } }: latest year, summed over categories.
export function censusByQuestion(dataValues = [], ids = {}, comparisons = []) {
  const totals = {};
  for (const item of dataValues) {
    const number = Number(item.value);
    if (item.value === "" || !Number.isFinite(number)) continue;
    const years = (totals[item.dataElement] ??= {});
    years[item.period] = (years[item.period] ?? 0) + number;
  }
  const result = {};
  for (const { inspectionCode, censusCode } of comparisons) {
    const questionId = ids[inspectionCode];
    const years = totals[censusCode];
    if (!questionId || !years) continue;
    const year = Object.keys(years).sort().at(-1);
    result[questionId] = { year, value: years[year] };
  }
  return result;
}

// The census value as the answer to the question: Yes/No or a number.
export function formatCensus(field, entry) {
  if (field.kind === "boolean") return entry.value > 0 ? "Yes" : "No";
  return String(entry.value);
}

export const censusLabel = (field, entry) =>
  "School records " + entry.year + ": " + formatCensus(field, entry);

export function censusDifference(field, answer, entry) {
  if (!entry || !isAnswered(answer)) return null;
  const direction = field.censusDirection;
  const records = "the " + entry.year + " school records";
  if (field.kind === "boolean") {
    const censusAnswer = entry.value > 0 ? "true" : "false";
    if (answer === censusAnswer) return null;
    // Computer lab: only Yes where the records have no computers.
    if (direction === "yes") {
      return answer === "true" ? "None in " + records : null;
    }
    return "The school records say " + formatCensus(field, entry);
  }
  const number = Number(answer);
  if (!Number.isFinite(number)) return null;
  const difference = number - entry.value;
  if (direction === "more") {
    return difference > 0
      ? "More than in " + records + " (" + entry.value + ")"
      : null;
  }
  if (Math.abs(difference) < MIN_DIFFERENCE) return null;
  if (entry.value === 0) return "The school records say 0";
  const share = Math.abs(difference) / entry.value;
  if (share < SHARE) return null;
  return (
    Math.round(share * 100) +
    " % " +
    (difference > 0 ? "more" : "fewer") +
    " than the school records"
  );
}

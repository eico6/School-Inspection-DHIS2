// The inspection report as assessment cards. The form (utils/form.js) lists
// questions one by one; a report reads better with the questions that belong
// together on one card: "Electricity" and its condition, "Classrooms" and the
// classrooms that are clean and secure.
//
// Grouping: a question that another question points to (`dependsOn`: a
// condition rating that follows a Yes/No or a number, or "clean and secure
// classrooms" that depends on "classrooms") is shown on the card of that
// question. Every other question starts a card.
//
// Variants: "ratio" (a number and the part of it that is fine), "number"
// (a count, with a condition when there is one), "category" (Yes/No or a
// choice, with a condition when there is one) and "text".
//
// Comparison (see compareAnswers): availability, condition and the clean and
// secure share are judged better or worse; plain counts only "changed", since
// more or fewer classrooms or toilets is not good or bad by itself.
import {
  formatAnswer,
  isAnswered,
  isHidden,
  isNotApplicable,
  needsFollowUp,
} from "./form";
import { formatCensus } from "./census";

const AVAILABLE = { true: "Available", false: "Unavailable" };

// Condition ratings are coded 1 (Inadequate) to 4 (Outstanding), as in
// utils/schoolPriority.js. Other codes are compared for equality only.
const rank = (field, value) => {
  const code = field.options?.find((option) => option.code === value)?.code;
  const number = Number(code);
  return code !== undefined && Number.isFinite(number) ? number : null;
};

const percent = (part, total) => Math.round((part / total) * 100);

const validRatio = (part, total) =>
  Number.isFinite(part) &&
  Number.isFinite(total) &&
  total > 0 &&
  part >= 0 &&
  part <= total;

const signed = (number) => (number > 0 ? "+" : "") + number;

// A change: { dimension, direction, text }. direction: "better" | "worse" |
// "neutral" (changed, no judgement) | "same" | "none" (no comparison).
const change = (dimension, direction, text) => ({ dimension, direction, text });

function compareAvailability(before, now) {
  if (!isAnswered(before) || !isAnswered(now)) {
    return change("availability", "none", "No comparison available");
  }
  if (before === now) return change("availability", "same", "Unchanged");
  return now === "true"
    ? change("availability", "better", "Now available")
    : change("availability", "worse", "No longer available");
}

function compareCondition(field, before, now) {
  if (!isAnswered(before) || !isAnswered(now)) {
    return change("condition", "none", "No comparison available");
  }
  if (before === now) return change("condition", "same", "Condition unchanged");
  const from = rank(field, before);
  const to = rank(field, now);
  if (from === null || to === null) {
    return change("condition", "neutral", "Condition changed");
  }
  return to > from
    ? change("condition", "better", "Condition improved")
    : change("condition", "worse", "Condition deteriorated");
}

function compareCount(label, before, now) {
  if (!isAnswered(before) || !isAnswered(now)) {
    return change("quantity", "none", "No comparison available");
  }
  const difference = Math.round((Number(now) - Number(before)) * 100) / 100;
  if (!Number.isFinite(difference)) {
    return change("quantity", "none", "No comparison available");
  }
  if (difference === 0) return change("quantity", "same", "Unchanged");
  return change(
    "quantity",
    "neutral",
    signed(difference) + (label ? " " + label : "") + " since last inspection",
  );
}

function condition(section, field, answers) {
  if (!field) return null;
  const value = answers[field.id];
  const applicable = !isHidden(section, field, answers);
  return {
    field,
    applicable,
    value,
    label: applicable && isAnswered(value) ? formatAnswer(field, value) : null,
    rank: applicable ? rank(field, value) : null,
    poor: applicable && needsFollowUp(field, value),
  };
}

// What one inspection says about a card: shown as "current" and "previous".
function readings(section, group, answers) {
  const { main, part, rating } = group;
  const value = answers?.[main.id];
  const read = { answered: isAnswered(value), value };
  read.condition = condition(section, rating, answers ?? {});
  if (group.variant === "ratio") {
    const total = Number(value);
    const clean = Number(answers?.[part.id]);
    read.total = total;
    read.part = clean;
    read.valid =
      isAnswered(value) &&
      isAnswered(answers?.[part.id]) &&
      validRatio(clean, total);
    read.percent = read.valid ? percent(clean, total) : null;
    read.answered = isAnswered(value) && isAnswered(answers?.[part.id]);
  }
  read.display =
    group.variant === "ratio"
      ? read.answered
        ? read.part + " / " + read.total
        : null
      : group.variant === "category" && main.kind === "boolean"
        ? read.answered
          ? AVAILABLE[value]
          : null
        : read.answered
          ? formatAnswer(main, value)
          : null;
  return read;
}

// The short line for the earlier inspection or the school records:
// "Available · Needs improvement".
function summary(read) {
  if (!read || !read.answered) return null;
  return [read.display, read.condition?.label].filter(Boolean).join(" · ");
}

function groupsOf(section) {
  const ids = new Set(section.fields.map((field) => field.id));
  return section.fields
    .filter((field) => !(field.dependsOn && ids.has(field.dependsOn)))
    .map((main) => {
      const children = section.fields.filter(
        (field) => field.dependsOn === main.id,
      );
      const part = children.find(
        (field) =>
          field.kind === "number" && field.notMoreThan?.id === main.id,
      );
      const rating = children.find((field) => field.kind === "choice");
      let variant = "category";
      if (main.kind === "number") variant = part ? "ratio" : "number";
      if (main.kind === "text") variant = "text";
      return { main, part, rating, variant };
    });
}

function recordOf(group, census) {
  const entry = census[group.main.id];
  if (!entry) return null;
  return {
    year: entry.year,
    display:
      group.main.kind === "boolean"
        ? entry.value > 0
          ? AVAILABLE.true
          : AVAILABLE.false
        : formatCensus(group.main, entry),
  };
}

function cardOf(section, group, answers, previous, census) {
  const { main, part, rating, variant } = group;
  const current = readings(section, group, answers);
  const before = previous ? readings(section, group, previous.values ?? {}) : null;
  const changes = [];

  if (previous) {
    if (variant === "ratio") {
      if (current.valid && before.valid) {
        const delta = current.part - before.part;
        const direction =
          current.percent > before.percent
            ? "better"
            : current.percent < before.percent
              ? "worse"
              : delta === 0
                ? "same"
                : "neutral";
        changes.push(
          change(
            "share",
            direction,
            direction === "same"
              ? "Unchanged"
              : signed(delta) +
                  " " +
                  part.label.toLowerCase() +
                  " since last inspection",
          ),
        );
      } else {
        changes.push(change("share", "none", "No comparison available"));
      }
    } else if (variant === "number") {
      changes.push(
        compareCount(
          "",
          before.answered ? before.value : undefined,
          current.answered ? current.value : undefined,
        ),
      );
    } else if (variant === "category") {
      if (main.kind === "boolean") {
        changes.push(
          compareAvailability(
            before.answered ? before.value : undefined,
            current.answered ? current.value : undefined,
          ),
        );
      } else if (current.answered && before.answered) {
        changes.push(
          before.value === current.value
            ? change("value", "same", "Unchanged")
            : change("value", "neutral", "Changed"),
        );
      } else {
        changes.push(change("value", "none", "No comparison available"));
      }
    }
    if (
      rating &&
      current.condition?.applicable &&
      before.condition?.applicable
    ) {
      changes.push(
        compareCondition(rating, before.condition.value, current.condition.value),
      );
    }
  }

  // "Needs attention": what the app already treats as a point to follow up
  // (not available, a poor condition), a count of 0 with a condition (no
  // such facility) and classrooms that are not all clean and secure.
  const attention =
    (main.kind === "boolean" && needsFollowUp(main, answers[main.id])) ||
    Boolean(current.condition?.poor) ||
    (variant === "number" &&
      Boolean(rating) &&
      current.answered &&
      Number(current.value) === 0) ||
    (variant === "ratio" && current.valid && current.part < current.total);

  return {
    id: main.id,
    sectionId: section.id,
    variant,
    kind: main.kind,
    title: main.label,
    subtitle: part?.label ?? null,
    notApplicableCondition:
      Boolean(rating) && isNotApplicable(section, rating, answers),
    current,
    previous: before,
    previousSummary: summary(before),
    record: recordOf(group, census),
    changes,
    attention,
    changed: changes.some((item) =>
      ["better", "worse", "neutral"].includes(item.direction),
    ),
  };
}

// form: the inspection form; entry: the inspection shown; previous: the
// inspection before it (or undefined); census: { questionId: { year, value } }.
// Returns { sections: [{ id, label, cards }], improvements, deteriorations,
// recordYears }. The counts are the better and worse changes on the cards, so
// the summary and the cards always agree. A facility can add to both (it is
// now available, but its condition got worse).
export function buildAssessment(form, entry, previous, census = {}) {
  const answers = entry?.values ?? {};
  const sections = (form?.sections ?? []).map((section) => ({
    id: section.id,
    label: section.label,
    cards: groupsOf(section).map((group) =>
      cardOf(section, group, answers, previous, census),
    ),
  }));
  const changes = sections.flatMap((section) =>
    section.cards.flatMap((card) => card.changes),
  );
  const recordYears = [
    ...new Set(
      sections.flatMap((section) =>
        section.cards.map((card) => card.record?.year).filter(Boolean),
      ),
    ),
  ].sort();
  return {
    sections,
    improvements: changes.filter((item) => item.direction === "better").length,
    deteriorations: changes.filter((item) => item.direction === "worse").length,
    recordYears,
  };
}

export const FILTERS = [
  { id: "all", label: "All findings", test: () => true },
  { id: "attention", label: "Needs attention", test: (card) => card.attention },
  { id: "changed", label: "Changed", test: (card) => card.changed },
];

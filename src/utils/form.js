// The inspection form is read from DHIS2 (queries/form.js). This file turns the
// response into the shape the pages use, and formats answers for display.
// Answers are stored and sent as DHIS2 values: booleans as "true" / "false",
// choices as their option code, numbers as text.

// The two inspection types. The codes are the contract with the Inspection Type
// option set in DHIS2 (UIDs may change, option codes must not). `label` is the
// short name the app shows. Follow-up first, as the start page lists them.
export const typeOptions = [
  { code: "FOLLOWUP_INSPECTION", label: "Follow-up" },
  { code: "ROUTINE_INSPECTION", label: "Routine" },
];

const BOOLEAN_TYPES = ["BOOLEAN", "TRUE_ONLY"];
const NUMBER_TYPES = [
  "NUMBER",
  "INTEGER",
  "INTEGER_POSITIVE",
  "INTEGER_ZERO_OR_POSITIVE",
  "INTEGER_NEGATIVE",
  "PERCENTAGE",
  "UNIT_INTERVAL",
];

// Data elements in the shared instance start with "SI - " (School Inspection).
// Inspectors do not need it, so it is cut off the question text.
const LABEL_PREFIX = /^SI\s*-\s*/;

// The form name is what DHIS2 itself shows in forms; it falls back to the name.
const labelOf = (dataElement) =>
  (dataElement.displayFormName || dataElement.displayName).replace(
    LABEL_PREFIX,
    "",
  );

const bySortOrder = (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0);

// kind: "boolean" | "choice" | "number" | "text".
// integer: whole numbers only. options: [{ code, label }] for a choice.
function toField({ compulsory, dataElement }) {
  const options = dataElement.optionSet?.options
    ? [...dataElement.optionSet.options]
        .sort(bySortOrder)
        .map((option) => ({ code: option.code, label: option.displayName }))
    : null;
  const base = {
    id: dataElement.id,
    label: labelOf(dataElement),
    required: Boolean(compulsory),
  };
  if (options) return { ...base, kind: "choice", options };
  if (BOOLEAN_TYPES.includes(dataElement.valueType)) {
    return { ...base, kind: "boolean" };
  }
  if (NUMBER_TYPES.includes(dataElement.valueType)) {
    return {
      ...base,
      kind: "number",
      integer: dataElement.valueType.startsWith("INTEGER"),
    };
  }
  return { ...base, kind: "text" };
}

// A choice question (a condition rating) that directly follows a Yes/No or a
// number question in its section belongs to it: it is asked only when that
// question says the thing exists (Yes, or a number above 0). `dependsOn` is the
// id of that question. When it does not exist, the condition stays empty and is
// not sent to DHIS2.
function linkConditions(fields) {
  return fields.map((field, index) => {
    const before = fields[index - 1];
    const follows =
      before && (before.kind === "boolean" || before.kind === "number");
    return field.kind === "choice" && follows
      ? { ...field, dependsOn: before.id }
      : field;
  });
}

// Is a condition question asked, given the answer to the question it follows?
const exists = (parent, value) =>
  parent.kind === "boolean" ? value === "true" : Number(value) > 0;

// True when a condition question is not asked: its parent says the thing does
// not exist (no library, no toilets) or is not answered yet.
export function isHidden(section, field, answers) {
  if (!field.dependsOn) return false;
  const parent = section.fields.find((item) => item.id === field.dependsOn);
  return parent ? !exists(parent, answers[parent.id]) : false;
}

// A condition that was skipped on purpose: its parent is answered and says the
// thing does not exist. (An unanswered parent is "not answered", not this.)
export function isNotApplicable(section, field, answers) {
  const parentValue = answers[field.dependsOn];
  return (
    isHidden(section, field, answers) &&
    parentValue !== undefined &&
    parentValue !== ""
  );
}

// How many questions of a section are dealt with: answered, or a condition
// that does not apply. The total stays the number of questions in the section.
export function doneCount(section, answers) {
  return section.fields.filter((field) => {
    const answer = answers[field.id];
    return (
      (answer !== undefined && answer !== "") ||
      isNotApplicable(section, field, answers)
    );
  }).length;
}

// The questions of a section the inspector has to see now.
export const visibleFields = (section, answers) =>
  section.fields.filter((field) => !isHidden(section, field, answers));

// New answers after one question changed. When its condition question stops
// applying, that answer is cleared so no stale rating is sent.
export function applyAnswer(sections, answers, fieldId, value) {
  const next = { ...answers, [fieldId]: value };
  for (const section of sections) {
    const parent = section.fields.find((field) => field.id === fieldId);
    if (!parent) continue;
    for (const field of section.fields) {
      if (field.dependsOn === fieldId && !exists(parent, value)) {
        delete next[field.id];
      }
    }
  }
  return next;
}

// program: the FORM_QUERY result. Returns
//   { stageId, typeElementId, sections: [{ id, label, fields }] }
// The Inspection Type question is found by its option codes, not by its UID,
// and is left out of `sections` (it is chosen on the start page).
// Throws an Error with a plain message when the program is not set up.
export function buildForm(program) {
  const stage = program?.programStages?.[0];
  if (!stage) {
    throw new Error("The inspection program has no questionnaire in DHIS2.");
  }
  const items = [...(stage.programStageDataElements ?? [])].sort(bySortOrder);

  const typeItem = items.find((item) =>
    item.dataElement.optionSet?.options?.some(
      (option) => option.code === typeOptions[1].code,
    ),
  );
  if (!typeItem) {
    throw new Error(
      "The Inspection Type question was not found in the inspection program.",
    );
  }

  const fields = items
    .filter((item) => item !== typeItem)
    .map(toField);
  const fieldById = new Map(fields.map((field) => [field.id, field]));
  const placed = new Set();

  const sections = [...(stage.programStageSections ?? [])]
    .sort(bySortOrder)
    .map((section) => {
      const sectionFields = (section.dataElements ?? [])
        .map((item) => fieldById.get(item.id))
        .filter(Boolean);
      sectionFields.forEach((field) => placed.add(field.id));
      return {
        id: section.id,
        label: section.displayName,
        fields: linkConditions(sectionFields),
      };
    })
    .filter((section) => section.fields.length > 0);

  // Questions that belong to no section still have to be asked.
  const rest = fields.filter((field) => !placed.has(field.id));
  if (rest.length > 0) {
    sections.push({
      id: "questions",
      label: sections.length > 0 ? "Other questions" : "Questions",
      fields: linkConditions(rest),
    });
  }

  return {
    stageId: stage.id,
    typeElementId: typeItem.dataElement.id,
    sections,
  };
}

export const isAnswered = (value) =>
  value !== undefined && value !== null && value !== "";

// A stored value as the inspector reads it: "true" → Yes, "3" → Good.
export function formatAnswer(field, value) {
  if (!isAnswered(value)) return "—";
  if (field.kind === "boolean") return value === "true" ? "Yes" : "No";
  if (field.kind === "choice") {
    return field.options.find((option) => option.code === value)?.label ?? value;
  }
  return value;
}

// --- What a follow-up should look at again (visit planner)

// Condition ratings Inadequate and Needs Improvement (option codes 1 and 2 of
// the 1–4 condition scale in DHIS2).
const LOW_RATINGS = ["1", "2"];

// An answer a follow-up should look at again: something the school does not
// have (the yes/no questions ask whether something is available), or a
// condition (a choice that belongs to the question before it, see
// linkConditions) rated Inadequate or Needs Improvement.
export const needsFollowUp = (field, value) =>
  (field.kind === "boolean" && value === "false") ||
  (field.kind === "choice" &&
    Boolean(field.dependsOn) &&
    LOW_RATINGS.includes(value));

// All such answers of one inspection, in the order of the form.
// form = see buildForm, or null when it could not be loaded (then there are
// none). values = { [dataElementId]: value }.
export function pointsToFollowUp(form, values) {
  return (form?.sections ?? [])
    .flatMap((section) => section.fields)
    .filter((field) => needsFollowUp(field, values[field.id]))
    .map((field) => ({
      id: field.id,
      label: field.label,
      answer: formatAnswer(field, values[field.id]),
    }));
}

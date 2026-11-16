// The inspection form: every question with its data element id (see the table
// in inspection-api-overview.md). Answers are stored and sent as DHIS2 values:
// booleans as "true" / "false", ratings as their option code, numbers as text.

// "Inspection Type" data element. It is chosen on the start page, so it is not
// part of `sections`. The saved value is the option code; `label` is the short
// name the app shows, `optionLabel` the name in DHIS2.
export const TYPE_ELEMENT_ID = "hf7hPfFGfch";
export const TYPE_OPTION_SET_ID = "fiSfU2rTNyu"; // shared by both choices
// The two options of the option set, in the order the app shows them.
export const typeOptions = [
  // The label must stay "Follow-up": pages and suggestNextType compare with it.
  { code: "FOLLOWUP_INSPECTION", label: "Follow-up", optionLabel: "Followup" },
  {
    code: "ROUTINE_INSPECTION",
    label: "Routine",
    optionLabel: "Routine",
  },
];

// Answer choices shared by all rating questions.
export const ratings = [
  { code: "1", label: "Inadequate" },
  { code: "2", label: "Needs Improvement" },
  { code: "3", label: "Good" },
  { code: "4", label: "Outstanding" },
];

// kind: "boolean" | "rating" | "number". integer: whole numbers only (toilets).
export const sections = [
  {
    id: "administration",
    label: "Administration",
    fields: [
      {
        id: "nKaKsAC77ZF",
        label: "Anti-bullying policies and interventions availability",
        kind: "boolean",
      },
    ],
  },
  {
    id: "infrastructure",
    label: "Infrastructure",
    fields: [
      { id: "ya5SyA5hej4", label: "Number of classrooms", kind: "number" },
      {
        id: "XIgpDhDC4Ol",
        label: "Classrooms clean and secure",
        kind: "number",
      },
      { id: "StSl5ec9ROz", label: "Electricity availability", kind: "boolean" },
      {
        id: "MH2eDd7qWxR",
        label: "Electricity supply condition",
        kind: "rating",
      },
      {
        id: "I13NTyLrHBm",
        label: "Toilets for learners and teachers",
        kind: "number",
        integer: true,
      },
      {
        id: "IVFiIObhvFO",
        label: "Toilets for learners and teachers condition",
        kind: "rating",
      },
      { id: "I5QJq5pVF4N", label: "Clean water availability", kind: "boolean" },
      {
        id: "SGbTS4E9ou3",
        label: "Clean water availability condition",
        kind: "rating",
      },
      {
        id: "n9KwS4rY2HC",
        label: "Handwashing facility available",
        kind: "boolean",
      },
      {
        id: "ie3bFiVatHT",
        label: "Handwashing facility condition",
        kind: "rating",
      },
    ],
  },
  {
    id: "resources",
    label: "Resources",
    fields: [
      { id: "Y6DQqwTdhiZ", label: "Library availability", kind: "boolean" },
      { id: "IAomDvMcUDr", label: "Library condition", kind: "rating" },
      {
        id: "Nvp4hIbXrzF",
        label: "Computer lab availability",
        kind: "boolean",
      },
      { id: "gzhjCMe7OyS", label: "Computer lab condition", kind: "rating" },
      { id: "XThfmg6f2oC", label: "Playground availability", kind: "boolean" },
      { id: "JzZfwXtdL6G", label: "Playground condition", kind: "rating" },
    ],
  },
];

export const isAnswered = (value) =>
  value !== undefined && value !== null && value !== "";

// The answer choices of a question, or undefined when it has none: the shared
// ratings, or the `options` of a question that only DHIS2 knows (see buildForm).
const choicesOf = (field) =>
  field.kind === "rating" ? ratings : field.options;

// A stored value as the inspector reads it: "true" → Yes, "3" → Good.
export function formatAnswer(field, value) {
  if (!isAnswered(value)) return "—";
  if (field.kind === "boolean") return value === "true" ? "Yes" : "No";
  return (
    choicesOf(field)?.find((choice) => choice.code === value)?.label ?? value
  );
}

// --- Reading recorded inspections (school page, report, visit planner)

// The 1–4 condition scale in DHIS2 ("Quality Condition - School Inspection").
const RATING_OPTION_SET_ID = "SGCIMWrjdpI";
// Ratings a follow-up should look at again: Inadequate and Needs Improvement.
const LOW_RATINGS = ["1", "2"];

// A question that is on the form in DHIS2 but not in `sections`, in the same
// shape as the fields there. Its label and answer choices come from DHIS2.
function fieldFrom(dataElement) {
  const { valueType, optionSet } = dataElement;
  const kind =
    valueType === "BOOLEAN" || valueType === "TRUE_ONLY"
      ? "boolean"
      : optionSet?.id === RATING_OPTION_SET_ID
        ? "rating"
        : optionSet
          ? "choice"
          : "text";
  return {
    id: dataElement.id,
    label: (dataElement.displayName ?? "").replace(/^SI - /, ""),
    kind,
    unknown: true, // not one of the app's own questions
    options:
      kind === "choice"
        ? (optionSet.options ?? []).map((option) => ({
            code: option.code,
            label: option.displayName,
          }))
        : undefined,
  };
}

// The form as it is shown for a recorded inspection: `sections`, plus an
// "Other questions" section for every question DHIS2 has on the form that the
// app does not know yet. The form in DHIS2 can change (the Inspection Type
// question was added on 10 Nov 2026), and a recorded answer must not be hidden.
// program = the School Inspection program with the questions of its stage
// (see PROGRAM_FIELDS in queries/schools.js). Returns { sections }.
export function buildForm(program) {
  const known = new Set(
    sections.flatMap((section) => section.fields.map((field) => field.id)),
  );
  const other = (program?.programStages?.[0]?.programStageDataElements ?? [])
    .map((item) => item.dataElement)
    .filter((item) => item.id !== TYPE_ELEMENT_ID && !known.has(item.id))
    .map(fieldFrom);
  return {
    sections: other.length
      ? [...sections, { id: "other", label: "Other questions", fields: other }]
      : sections,
  };
}

// false for an answer that is not one of the question's choices, such as a
// rating of 5 on the 1–4 scale. Our instance has an inspection with such a
// value, so it is shown as recorded and marked, not hidden.
export function isKnownAnswer(field, value) {
  const choices = choicesOf(field);
  return (
    !isAnswered(value) ||
    !choices ||
    choices.some((choice) => choice.code === value)
  );
}

// An answer a follow-up should look at again: something the school does not
// have (all yes/no questions in `sections` ask whether something is
// available), or a condition rated Inadequate or Needs Improvement. Never for
// a question the app does not know: what "No" means there is not known.
export const needsFollowUp = (field, value) =>
  !field.unknown &&
  ((field.kind === "boolean" && value === "false") ||
    (field.kind === "rating" && LOW_RATINGS.includes(value)));

// All such answers of one inspection, in the order of the form.
// form = see buildForm (the app's own `sections` when it is not loaded yet),
// values = { [dataElementId]: value }.
export function pointsToFollowUp(form, values) {
  return (form ?? { sections }).sections
    .flatMap((section) => section.fields)
    .filter((field) => needsFollowUp(field, values[field.id]))
    .map((field) => ({
      id: field.id,
      label: field.label,
      answer: formatAnswer(field, values[field.id]),
    }));
}

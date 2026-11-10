// The inspection questionnaire: which questions it has, how answers are shown,
// and which answers a follow-up should look at again.
import { INSPECTION_TYPE_ELEMENT } from "./inspection";

// The 1–4 condition scale shared by all rating questions
// ("Quality Condition - School Inspection").
export const RATING_OPTION_SET = "SGCIMWrjdpI";
// 1 = Inadequate, 2 = Needs Improvement.
const LOW_RATINGS = ["1", "2"];

// DHIS2 has the questions in one section ("Inspection form"). The app shows
// them in the three groups of the paper form. A question that is not listed
// here is shown under "Other questions", so a new question is never hidden.
const SECTIONS = [
  { id: "administration", label: "Administration", questions: ["nKaKsAC77ZF"] },
  {
    id: "infrastructure",
    label: "Infrastructure",
    questions: [
      "ya5SyA5hej4", // Number of classrooms
      "XIgpDhDC4Ol", // Classrooms clean and secure
      "StSl5ec9ROz", // Electricity availability
      "MH2eDd7qWxR", // Electricity supply condition
      "I13NTyLrHBm", // Toilets for learners and teachers
      "IVFiIObhvFO", // Toilets condition
      "I5QJq5pVF4N", // Clean water availability
      "SGbTS4E9ou3", // Clean water condition
      "n9KwS4rY2HC", // Handwashing facility available
      "ie3bFiVatHT", // Handwashing facility condition
    ],
  },
  {
    id: "resources",
    label: "Resources",
    questions: [
      "Y6DQqwTdhiZ", // Library availability
      "IAomDvMcUDr", // Library condition
      "Nvp4hIbXrzF", // Computer lab availability
      "gzhjCMe7OyS", // Computer lab condition
      "XThfmg6f2oC", // Playground availability
      "JzZfwXtdL6G", // Playground condition
    ],
  },
];

// program = the School Inspection program with its stage's questions
// (see PROGRAM_FIELDS in queries/schools.js).
// Returns { fields: Map of question id -> field, sections: [{ id, label, fields }] }.
export function buildForm(program) {
  const fields = new Map();
  const stage = program?.programStages?.[0];
  for (const { dataElement } of stage?.programStageDataElements ?? []) {
    // The type is shown next to the inspection date, not as an answer.
    if (dataElement.id === INSPECTION_TYPE_ELEMENT) continue;
    fields.set(dataElement.id, {
      id: dataElement.id,
      label: (dataElement.displayName ?? "").replace(/^SI - /, ""),
      valueType: dataElement.valueType,
      optionSet: dataElement.optionSet?.id ?? null,
      options: dataElement.optionSet?.options ?? [],
    });
  }

  const placed = new Set(SECTIONS.flatMap((section) => section.questions));
  const sections = SECTIONS.map((section) => ({
    id: section.id,
    label: section.label,
    fields: section.questions
      .filter((id) => fields.has(id))
      .map((id) => fields.get(id)),
  }));
  const other = [...fields.values()].filter((field) => !placed.has(field.id));
  if (other.length) {
    sections.push({ id: "other", label: "Other questions", fields: other });
  }
  return {
    fields,
    sections: sections.filter((section) => section.fields.length),
  };
}

const isAnswered = (value) =>
  value !== undefined && value !== null && value !== "";

// The answer as an inspector reads it: "Yes", "Good", "20". null = not answered.
export function answerText(field, value) {
  if (!isAnswered(value)) return null;
  if (field.valueType === "BOOLEAN" || field.valueType === "TRUE_ONLY") {
    return value === "true" ? "Yes" : "No";
  }
  const option = field.options.find((item) => item.code === value);
  return option ? option.displayName : value;
}

// false for an answer that is not one of the question's choices, such as a
// rating of 5 on the 1–4 scale. Our instance has an inspection with such a
// value, so it is shown as recorded and marked, not hidden.
export const isKnownAnswer = (field, value) =>
  !isAnswered(value) ||
  !field.options.length ||
  field.options.some((item) => item.code === value);

// An answer a follow-up should look at again: something the school does not
// have (all yes/no questions ask whether something is available), or a
// condition rated Inadequate or Needs Improvement.
export const needsFollowUp = (field, value) =>
  (field.valueType === "BOOLEAN" && value === "false") ||
  (field.optionSet === RATING_OPTION_SET && LOW_RATINGS.includes(value));

// All such answers of one inspection, in the order of the form.
// answers = { questionId: answer }.
export function pointsToFollowUp(form, answers) {
  if (!form) return [];
  return form.sections
    .flatMap((section) => section.fields)
    .filter((field) => needsFollowUp(field, answers[field.id]))
    .map((field) => ({
      id: field.id,
      label: field.label,
      answer: answerText(field, answers[field.id]),
    }));
}

// The inspection form: every question with its data element id (see the table
// in inspection-api-overview.md). Answers are stored and sent as DHIS2 values:
// booleans as "true" / "false", ratings as their option code, numbers as text.

// "Inspection Type" data element. It is chosen on the start page, so it is not
// part of `sections`. The saved value is the option code; `label` is the short
// name the app shows, `optionLabel` the name in DHIS2.
export const TYPE_ELEMENT_ID = "hf7hPfFGfch";
export const TYPE_OPTION_SET_ID = "nuXzgK5uk2o"; // shared by both choices
// The two options of the option set, in the order the app shows them.
export const typeOptions = [
  { code: "FOLLOWUP_INSPECTION", label: "Follow-up", optionLabel: "Follow up" },
  {
    code: "ROUTINE_INSPECTION",
    label: "Routine",
    optionLabel: "Routine inspection",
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

// A stored value as the inspector reads it: "true" → Yes, "3" → Good.
export function formatAnswer(field, value) {
  if (value === undefined || value === null || value === "") return "—";
  if (field.kind === "boolean") return value === "true" ? "Yes" : "No";
  if (field.kind === "rating") {
    return ratings.find((rating) => rating.code === value)?.label ?? value;
  }
  return value;
}

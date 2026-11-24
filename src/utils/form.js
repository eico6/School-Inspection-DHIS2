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
    code: dataElement.code ?? null,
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

const isBlank = (answer) => answer === undefined || answer === "";

// Why an answer is not acceptable ("" = fine). A blank is a problem for any
// question that must be answered; numbers must be 0 or more (whole numbers
// where the question counts things like toilets), and not more than their
// limit when they have one (classrooms clean and secure ≤ classrooms), and
// not above the highest possible answer (field.max, against typing mistakes).
export function answerProblem(field, value, answers = {}) {
  if (isBlank(value)) return "Answer this question";
  if (field.kind === "number") {
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0) {
      return "Enter a number, 0 or more";
    }
    if (field.integer && !Number.isInteger(number)) {
      return "Enter a whole number";
    }
    if (field.max !== undefined && number > field.max) {
      return "Can't be more than " + field.max + ". Check the number.";
    }
    const limit = field.notMoreThan && answers[field.notMoreThan.id];
    if (!isBlank(limit) && number > Number(limit)) {
      return (
        "Can't be more than the " +
        field.notMoreThan.label.toLowerCase() +
        " (" +
        limit +
        ")"
      );
    }
  }
  return "";
}

// Must this question be answered now? Questions marked compulsory in DHIS2 are
// required, and so is a condition dropdown that is shown (its parent says the
// thing exists). A condition that does not apply is never required.
export function isRequired(section, field, answers) {
  if (isHidden(section, field, answers)) return false;
  return field.required || Boolean(field.dependsOn);
}

// The questions of one section that block moving on: required and unanswered,
// or answered with a value that is not valid. A condition that does not apply
// never blocks.
export function missingInSection(section, answers) {
  return section.fields.filter((field) => {
    if (isHidden(section, field, answers)) return false;
    const answer = answers[field.id];
    if (isBlank(answer)) return isRequired(section, field, answers);
    return answerProblem(field, answer, answers) !== "";
  });
}

// Per section: [{ section, fields }]. Empty when the form is complete.
export function missingAnswers(sections, answers) {
  return sections
    .map((section) => ({
      section,
      fields: missingInSection(section, answers),
    }))
    .filter((item) => item.fields.length > 0);
}

export function doneCount(section, answers) {
  return section.fields.filter((field) => {
    const answer = answers[field.id];
    return (
      (!isBlank(answer) && !answerProblem(field, answer, answers)) ||
      isNotApplicable(section, field, answers)
    );
  }).length;
}

export const visibleFields = (section, answers) =>
  section.fields.filter((field) => !isHidden(section, field, answers));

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

// config: the app settings (limits by question code, the census pairing).
export function buildForm(program, config) {
  const rules = config.validationRules;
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
  const fieldByCode = new Map(
    fields.filter((field) => field.code).map((field) => [field.code, field]),
  );
  // Limits for number questions, see the app settings (keyed by question code).
  for (const field of fields) {
    if (field.kind !== "number" || !field.code) continue;
    if (rules.maxAnswer[field.code] !== undefined) {
      field.max = rules.maxAnswer[field.code];
    }
    if (rules.warnAbove[field.code] !== undefined) {
      field.warnAbove = rules.warnAbove[field.code];
    }
    if (rules.maxChange[field.code] !== undefined) {
      field.maxChange = rules.maxChange[field.code];
    }
  }
  // Which way a difference from the census is worth pointing out.
  for (const item of config.censusComparisons) {
    const field = fieldByCode.get(item.inspectionCode);
    if (field && item.direction) field.censusDirection = item.direction;
  }
  for (const [code, limitCode] of Object.entries(rules.notMoreThan)) {
    const field = fieldByCode.get(code);
    const limit = fieldByCode.get(limitCode);
    if (field && limit) {
      field.notMoreThan = { id: limit.id, label: limit.label };
      field.dependsOn = limit.id;
    }
  }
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

  const rest = fields.filter((field) => !placed.has(field.id));
  if (rest.length > 0) {
    sections.push({
      id: "questions",
      label: sections.length > 0 ? "Other questions" : "Questions",
      fields: linkConditions(rest),
    });
  }

  return {
    programId: program.id,
    stageId: stage.id,
    typeElementId: typeItem.dataElement.id,
    sections,
  };
}

// { question code: question id } for every question of the form that has a
// code. The rules in the app settings name questions by code; answers are stored
// by id.
export const idsByCode = (form) =>
  Object.fromEntries(
    (form?.sections ?? [])
      .flatMap((section) => section.fields)
      .filter((field) => field.code)
      .map((field) => [field.code, field.id]),
  );

export const isAnswered = (value) =>
  value !== undefined && value !== null && value !== "";

export function formatAnswer(field, value) {
  if (!isAnswered(value)) return "—";
  if (field.kind === "boolean") return value === "true" ? "Yes" : "No";
  if (field.kind === "choice") {
    return field.options.find((option) => option.code === value)?.label ?? value;
  }
  return value;
}

const LOW_RATINGS = ["1", "2"];

export const needsFollowUp = (field, value) =>
  (field.kind === "boolean" && value === "false") ||
  (field.kind === "choice" &&
    Boolean(field.dependsOn) &&
    LOW_RATINGS.includes(value));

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

// Answers that differ from the same question in the latest inspection:
// [{ id, label, from, to }]. Unanswered questions and conditions that do not
// apply are left out.
export function changesSinceLastVisit(form, answers, previous) {
  return (form?.sections ?? []).flatMap((section) =>
    visibleFields(section, answers).flatMap((field) => {
      const now = answers[field.id];
      const before = previous?.[field.id];
      if (!isAnswered(now) || !isAnswered(before)) return [];
      const same =
        field.kind === "number"
          ? Number(now) === Number(before)
          : now === before;
      return same
        ? []
        : [
            {
              id: field.id,
              label: field.label,
              from: formatAnswer(field, before),
              to: formatAnswer(field, now),
            },
          ];
    }),
  );
}

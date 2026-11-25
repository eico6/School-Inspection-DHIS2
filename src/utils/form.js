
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

const LABEL_PREFIX = /^SI\s*-\s*/;

const labelOf = (dataElement) =>
  (dataElement.displayFormName || dataElement.displayName).replace(
    LABEL_PREFIX,
    "",
  );

const bySortOrder = (a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0);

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

const exists = (parent, value) =>
  parent.kind === "boolean" ? value === "true" : Number(value) > 0;

export function isHidden(section, field, answers) {
  if (!field.dependsOn) return false;
  const parent = section.fields.find((item) => item.id === field.dependsOn);
  return parent ? !exists(parent, answers[parent.id]) : false;
}

export function isNotApplicable(section, field, answers) {
  const parentValue = answers[field.dependsOn];
  return (
    isHidden(section, field, answers) &&
    parentValue !== undefined &&
    parentValue !== ""
  );
}

const isBlank = (answer) => answer === undefined || answer === "";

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

export function isRequired(section, field, answers) {
  if (isHidden(section, field, answers)) return false;
  return field.required || Boolean(field.dependsOn);
}

export function missingInSection(section, answers) {
  return section.fields.filter((field) => {
    if (isHidden(section, field, answers)) return false;
    const answer = answers[field.id];
    if (isBlank(answer)) return isRequired(section, field, answers);
    return answerProblem(field, answer, answers) !== "";
  });
}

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

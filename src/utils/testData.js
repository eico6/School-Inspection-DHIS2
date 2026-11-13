// Shared by the unit tests: a cut-down copy of the School Inspection program as
// DHIS2 returns it (see PROGRAM_FIELDS in queries/schools.js).
const RATINGS = {
  id: "SGCIMWrjdpI",
  options: [
    { code: "1", displayName: "Inadequate" },
    { code: "2", displayName: "Needs Improvement" },
    { code: "3", displayName: "Good" },
    { code: "4", displayName: "Outstanding" },
  ],
};

const question = (id, displayName, valueType, optionSet) => ({
  dataElement: { id, displayName, valueType, optionSet },
});

export const PROGRAM = {
  organisationUnits: [{ id: "schoolA" }, { id: "schoolB" }],
  programStages: [
    {
      id: "eJiBjm9Rl7E",
      programStageDataElements: [
        question("ya5SyA5hej4", "SI - Number of classrooms", "NUMBER"),
        question("Y6DQqwTdhiZ", "SI - Library availability", "BOOLEAN"),
        question(
          "IAomDvMcUDr",
          "SI - Library condition",
          "INTEGER_POSITIVE",
          RATINGS,
        ),
        question(
          "I13NTyLrHBm",
          "SI - Toilets for learners and teachers",
          "INTEGER_ZERO_OR_POSITIVE",
        ),
        question(
          "nKaKsAC77ZF",
          "SI - Anti-bullying policies and interventions availability",
          "BOOLEAN",
        ),
        question("H3KCOzXt2GQ", "Inspection Type", "TEXT", {
          id: "nuXzgK5uk2o",
          options: [
            { code: "ROUTINE_INSPECTION", displayName: "Routine inspection" },
            { code: "FOLLOW_UP", displayName: "Follow up" },
          ],
        }),
      ],
    },
  ],
};

// An inspection event with the given answers ({ questionId: value }).
export const inspection = (
  id,
  orgUnit,
  occurredAt,
  answers = {},
  notes = [],
) => ({
  event: id,
  status: "COMPLETED",
  orgUnit,
  occurredAt,
  dataValues: Object.entries(answers).map(([dataElement, value]) => ({
    dataElement,
    value,
  })),
  notes: notes.map((value, index) => ({
    value,
    storedAt: `2026-01-01T00:00:0${index}.000`,
  })),
});

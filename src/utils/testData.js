// Shared by the unit tests: a cut-down copy of the School Inspection program as
// DHIS2 returns it to FORM_QUERY (queries/form.js), plus the schools it is
// assigned to (PROGRAM_FIELDS in queries/schools.js).
const RATINGS = {
  id: "SGCIMWrjdpI",
  options: [
    { code: "1", displayName: "Inadequate", sortOrder: 1 },
    { code: "2", displayName: "Needs Improvement", sortOrder: 2 },
    { code: "3", displayName: "Good", sortOrder: 3 },
    { code: "4", displayName: "Outstanding", sortOrder: 4 },
  ],
};

let order = 0;
const question = (id, displayName, valueType, optionSet) => ({
  compulsory: false,
  sortOrder: ++order,
  dataElement: { id, displayName, valueType, optionSet },
});

const section = (id, displayName, sortOrder, ids) => ({
  id,
  displayName,
  sortOrder,
  dataElements: ids.map((item) => ({ id: item })),
});

export const PROGRAM = {
  id: "UxK2o06ScIe",
  organisationUnits: [{ id: "schoolA" }, { id: "schoolB" }],
  programStages: [
    {
      id: "eJiBjm9Rl7E",
      programStageSections: [
        section("admin", "Administration", 1, ["nKaKsAC77ZF"]),
        section("infra", "Infrastructure", 2, ["ya5SyA5hej4", "I13NTyLrHBm"]),
        section("resources", "Resources", 3, ["Y6DQqwTdhiZ", "IAomDvMcUDr"]),
      ],
      programStageDataElements: [
        question("hf7hPfFGfch", "Inspection Type", "TEXT", {
          id: "fiSfU2rTNyu",
          options: [
            { code: "ROUTINE_INSPECTION", displayName: "Routine" },
            { code: "FOLLOWUP_INSPECTION", displayName: "Followup" },
          ],
        }),
        question(
          "nKaKsAC77ZF",
          "SI - Anti-bullying policies and interventions availability",
          "BOOLEAN",
        ),
        question("ya5SyA5hej4", "SI - Number of classrooms", "NUMBER"),
        question(
          "I13NTyLrHBm",
          "SI - Toilets for learners and teachers",
          "INTEGER_ZERO_OR_POSITIVE",
        ),
        question("Y6DQqwTdhiZ", "SI - Library availability", "BOOLEAN"),
        question(
          "IAomDvMcUDr",
          "SI - Library condition",
          "INTEGER_POSITIVE",
          RATINGS,
        ),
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

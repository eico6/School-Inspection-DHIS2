import { PROGRAM_ID, SCHOOL_LEVEL } from "../utils/inspection";

// The areas (usually districts) assigned to the logged-in user.
export const ME_QUERY = {
  me: {
    resource: "me",
    params: { fields: "organisationUnits[id,displayName]" },
  },
};

// A school with what the planner shows about it: district and region, map
// position (geometry, missing for many schools), and opening and closing date.
const SCHOOL_FIELDS =
  "id,displayName,code,openingDate,closedDate,geometry,parent[displayName,parent[displayName]]";

// Every inspection with its answers and notes: the latest one per school tells
// what a follow-up has to check.
const EVENT_FIELDS =
  "event,status,orgUnit,occurredAt,dataValues[dataElement,value],notes[value,storedAt]";

// The schools the program is assigned to (inspections can only be saved for
// these), and the questions of the inspection form with their answer choices.
const PROGRAM_FIELDS =
  "organisationUnits[id],programStages[id,programStageDataElements[dataElement[id,displayName,valueType,optionSet[id,options[code,displayName]]]]]";

// For every assigned area: its schools, and all inspection events below it
// (newest first). Keys are schools0/events0, schools1/events1, ...
// An assigned area can be a district, region or the whole country, so schools
// are found by level, not by "children".
export function buildSchoolsQuery(areas) {
  const query = {
    program: {
      resource: "programs",
      id: PROGRAM_ID,
      params: { fields: PROGRAM_FIELDS },
    },
  };
  areas.forEach((area, index) => {
    query[`schools${index}`] = {
      resource: "organisationUnits",
      params: {
        filter: [`path:like:${area.id}`, `level:eq:${SCHOOL_LEVEL}`],
        fields: SCHOOL_FIELDS,
        paging: false,
      },
    };
    query[`events${index}`] = {
      resource: "tracker/events",
      params: {
        program: PROGRAM_ID,
        orgUnit: area.id,
        orgUnitMode: "DESCENDANTS",
        order: "occurredAt:desc",
        fields: EVENT_FIELDS,
        paging: false,
      },
    };
  });
  return query;
}

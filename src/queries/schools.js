import { PROGRAM_ID, SCOPE_ID } from "../constants";
import { SCHOOL_LEVEL } from "../utils/inspection";

// The area the app works in (SCOPE_ID). DHIS2 still decides whether the
// logged-in user may see it, so a user without access gets an error here.
export const AREA_QUERY = {
  area: {
    resource: "organisationUnits",
    id: SCOPE_ID,
    params: { fields: "id,displayName" },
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
// these). The questions of the form come from queries/form.js.
const PROGRAM_FIELDS = "organisationUnits[id]";

// For every assigned area: its schools, and all inspection events below it
// (newest first). Keys are schools0/events0, schools1/events1, ...
// The area can be a district, region or the whole country, so schools are
// found by level, not by "children".
//
// programUnits: the schools the inspection program is assigned to. Only those
// are shown, so the schools to inspect are chosen in DHIS2 (Maintenance →
// Program → Organisation units), not in the app.
export function buildSchoolsQuery(areas) {
  const query = {
    programUnits: {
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

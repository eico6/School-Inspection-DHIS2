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

// For every assigned area: its schools, and all inspection events below it
// (newest first). Keys are schools0/events0, schools1/events1, ...
// The area can be a district, region or the whole country, so schools are
// found by level, not by "children".
export function buildSchoolsQuery(areas) {
  const query = {};
  areas.forEach((area, index) => {
    query[`schools${index}`] = {
      resource: "organisationUnits",
      params: {
        filter: [`path:like:${area.id}`, `level:eq:${SCHOOL_LEVEL}`],
        fields: "id,displayName,code,parent[displayName]",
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
        fields: "event,orgUnit,occurredAt,dataValues[dataElement,value]",
        paging: false,
      },
    };
  });
  return query;
}

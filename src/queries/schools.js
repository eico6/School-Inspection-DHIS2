import { PROGRAM_ID } from "../constants";
import { SCHOOL_LEVEL } from "../utils/inspection";

// The areas (usually districts) assigned to the logged-in user.
export const ME_QUERY = {
  me: {
    resource: "me",
    params: { fields: "organisationUnits[id,displayName]" },
  },
};

// For every assigned area: its schools, and all inspection events below it
// (newest first). Keys are schools0/events0, schools1/events1, ...
// An assigned area can be a district, region or the whole country, so schools
// are found by level, not by "children".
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

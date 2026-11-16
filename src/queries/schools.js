import { PROGRAM_ID, SCHOOL_LEVEL } from "../utils/inspection";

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
        fields: "id,displayName,code,parent[id,displayName],geometry",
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
        fields: "event,orgUnit,occurredAt,notes[value],dataValues[dataElement,value]",
        paging: false,
      },
    };
  });
  return query;
}

// District outlines (level 3) under the assigned areas, only for the map
// background. Keys are bounds0, bounds1, ...
export const DISTRICT_LEVEL = 3;
export function buildBoundariesQuery(areas) {
  const query = {};
  areas.forEach((area, index) => {
    query[`bounds${index}`] = {
      resource: "organisationUnits",
      params: {
        filter: [`path:like:${area.id}`, `level:eq:${DISTRICT_LEVEL}`],
        fields: "id,displayName,geometry",
        paging: false,
      },
    };
  });
  return query;
}

// Outline of the assigned areas themselves (e.g. Banjul and Kanifing).
export function buildAreaOutlinesQuery(areas) {
  return {
    areaOutlines: {
      resource: "organisationUnits",
      params: {
        filter: [`id:in:[${areas.map((area) => area.id).join(",")}]`],
        fields: "id,displayName,geometry",
        paging: false,
      },
    },
  };
}

// Outlines of the districts that the assigned schools belong to. The ids are
// given when the query runs (refetch({ ids })), because they are only known
// after the schools have loaded.
export const PARENT_OUTLINES_QUERY = {
  areaOutlines: {
    resource: "organisationUnits",
    params: ({ ids }) => ({
      filter: [`id:in:[${ids}]`],
      fields: "id,displayName,geometry",
      paging: false,
    }),
  },
};

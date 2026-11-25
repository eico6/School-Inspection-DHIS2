import { SCHOOL_LEVEL } from "../utils/inspection";


export const buildAreaQuery = (config) => ({
  area: {
    resource: "organisationUnits",
    id: config.scopeId,
    params: { fields: "id,displayName" },
  },
});


const SCHOOL_FIELDS =
  "id,displayName,code,openingDate,closedDate,parent[displayName,parent[displayName]]";

// No answers here, they are fetched separately (buildEventDetailsQuery).
const EVENT_FIELDS = "event,orgUnit,occurredAt";

const EVENT_DETAIL_FIELDS = "event,orgUnit,occurredAt,dataValues[dataElement,value]";

// Keeps the URL short.
export const DETAILS_PER_REQUEST = 100;

const RECOMMENDATION_FIELDS =
  "event,status,orgUnit,occurredAt,dataValues[dataElement,value]";

const PROGRAM_FIELDS = "organisationUnits[id]";

export function buildSchoolsQuery(areas, config) {
  const query = {
    programUnits: {
      resource: "programs",
      id: config.programId,
      params: { fields: PROGRAM_FIELDS },
    },
    // A school needs both programs: inspections are saved in one, and their
    // recommendations in the other, in the same request.
    recommendationUnits: {
      resource: "programs",
      id: config.recommendationsProgramId,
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
        program: config.programId,
        orgUnit: area.id,
        orgUnitMode: "DESCENDANTS",
        order: "occurredAt:desc",
        fields: EVENT_FIELDS,
        paging: false,
      },
    };
    query[`recommendations${index}`] = {
      resource: "tracker/events",
      params: {
        program: config.recommendationsProgramId,
        orgUnit: area.id,
        orgUnitMode: "DESCENDANTS",
        order: "occurredAt:desc",
        fields: RECOMMENDATION_FIELDS,
        paging: false,
      },
    };
  });
  return query;
}

export const buildEventDetailsQuery = (programId, eventIds) => ({
  events: {
    resource: "tracker/events",
    params: {
      program: programId,
      events: eventIds.join(","),
      fields: EVENT_DETAIL_FIELDS,
      paging: false,
    },
  },
});

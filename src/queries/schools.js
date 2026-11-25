import { SCHOOL_LEVEL } from "../utils/inspection";


// The areas (org units) the app works in. With `scopeId` in the settings it is
// that one org unit. Without it, it is the signed-in user's own org units that
// contain a school the inspection program is assigned to (see areasFrom).
export const buildAreaQuery = (config) =>
  config.scopeId
    ? {
        area: {
          resource: "organisationUnits",
          id: config.scopeId,
          params: { fields: "id,displayName" },
        },
      }
    : {
        me: {
          resource: "me",
          params: { fields: "organisationUnits[id,displayName,path]" },
        },
        assigned: {
          resource: "programs",
          id: config.programId,
          params: { fields: "organisationUnits[id,path]" },
        },
      };

// [{ id, displayName }] from the answer to buildAreaQuery, or null while it is
// not there. In the user's case: their org units that have an assigned school
// below (or are one), without the ones inside another of them.
export function areasFrom(data) {
  if (data?.area) return [data.area];
  if (!data?.me) return null;
  const assigned = (data.assigned?.organisationUnits ?? []).map((unit) => ({
    id: unit.id,
    path: (unit.path ?? "").split("/"),
  }));
  const mine = (data.me.organisationUnits ?? []).filter((unit) =>
    assigned.some((item) => item.path.includes(unit.id)),
  );
  return mine
    .filter(
      (unit) =>
        !mine.some(
          (other) =>
            other.id !== unit.id && (unit.path ?? "").split("/").includes(other.id),
        ),
    )
    .map(({ id, displayName }) => ({
      id,
      displayName,
      // The assigned schools below this area: the app asks for only these,
      // not for every school under it.
      schoolIds: assigned
        .filter((item) => item.path.includes(id))
        .map((item) => item.id),
    }));
}


const SCHOOL_FIELDS =
  "id,displayName,code,openingDate,closedDate,parent[displayName,parent[displayName]]";

// No answers here, they are fetched separately (buildEventDetailsQuery).
const EVENT_FIELDS = "event,orgUnit,occurredAt";

const EVENT_DETAIL_FIELDS = "event,orgUnit,occurredAt,dataValues[dataElement,value]";

// Keeps the URL short.
export const DETAILS_PER_REQUEST = 100;
const MAX_BY_ID = 150;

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
        filter: [
          // A short list of known schools is asked for by id; otherwise (the
          // fixed district, or very many) everything below the area.
          area.schoolIds?.length > 0 && area.schoolIds.length <= MAX_BY_ID
            ? `id:in:[${area.schoolIds.join(",")}]`
            : `path:like:${area.id}`,
          `level:eq:${SCHOOL_LEVEL}`,
        ],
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

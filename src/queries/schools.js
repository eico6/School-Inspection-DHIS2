import { SCHOOL_LEVEL } from "../utils/inspection";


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
      schoolIds: assigned
        .filter((item) => item.path.includes(id))
        .map((item) => item.id),
    }));
}


const SCHOOL_FIELDS =
  "id,displayName,code,openingDate,closedDate,parent[displayName,parent[displayName]]";

const EVENT_FIELDS = "event,orgUnit,occurredAt";

const EVENT_DETAIL_FIELDS = "event,orgUnit,occurredAt,dataValues[dataElement,value]";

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

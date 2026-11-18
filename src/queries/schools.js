import { PROGRAM_ID, RECOMMENDATIONS_PROGRAM_ID, SCOPE_ID } from "../constants";
import { SCHOOL_LEVEL } from "../utils/inspection";


export const AREA_QUERY = {
  area: {
    resource: "organisationUnits",
    id: SCOPE_ID,
    params: { fields: "id,displayName" },
  },
};


const SCHOOL_FIELDS =
  "id,displayName,code,openingDate,closedDate,parent[displayName,parent[displayName]]";

const EVENT_FIELDS =
  "event,status,orgUnit,occurredAt,dataValues[dataElement,value],notes[value,storedAt]";

const RECOMMENDATION_FIELDS =
  "event,status,orgUnit,occurredAt,dataValues[dataElement,value]";

const PROGRAM_FIELDS = "organisationUnits[id]";

export function buildSchoolsQuery(areas) {
  const query = {
    programUnits: {
      resource: "programs",
      id: PROGRAM_ID,
      params: { fields: PROGRAM_FIELDS },
    },
    // A school needs both programs: inspections are saved in one, and their
    // recommendations in the other, in the same request.
    recommendationUnits: {
      resource: "programs",
      id: RECOMMENDATIONS_PROGRAM_ID,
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
    query[`recommendations${index}`] = {
      resource: "tracker/events",
      params: {
        program: RECOMMENDATIONS_PROGRAM_ID,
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

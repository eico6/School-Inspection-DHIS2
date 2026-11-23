import { PROGRAM_ID } from "../constants";

export const INSPECTION_DATES_QUERY = {
  events: {
    resource: "tracker/events",
    params: ({ schoolId }) => ({
      program: PROGRAM_ID,
      orgUnit: schoolId,
      fields: "event,occurredAt",
      paging: false,
    }),
  },
};

export const HISTORY_QUERY = {
  events: {
    resource: "tracker/events",
    params: ({ schoolId }) => ({
      program: PROGRAM_ID,
      orgUnit: schoolId,
      order: "occurredAt:desc",
      fields:
        "event,occurredAt,status,createdBy,dataValues[dataElement,value],notes[note,value,storedAt,createdBy[displayName]]",
      paging: false,
    }),
  },
};

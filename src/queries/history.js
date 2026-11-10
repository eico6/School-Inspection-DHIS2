import { PROGRAM_ID } from "../utils/inspection";

// All inspections of one school, newest first, with the answers and the notes
// that carry the inspection type and the recommendations.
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

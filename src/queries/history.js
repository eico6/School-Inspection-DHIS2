// Both queries take the inspection program: variables { schoolId, programId }.
export const INSPECTION_DATES_QUERY = {
  events: {
    resource: "tracker/events",
    params: ({ schoolId, programId }) => ({
      program: programId,
      orgUnit: schoolId,
      fields: "event,occurredAt",
      paging: false,
    }),
  },
};

export const HISTORY_QUERY = {
  events: {
    resource: "tracker/events",
    params: ({ schoolId, programId }) => ({
      program: programId,
      orgUnit: schoolId,
      order: "occurredAt:desc",
      fields:
        "event,occurredAt,status,createdBy,dataValues[dataElement,value],notes[note,value,storedAt,createdBy[displayName]]",
      paging: false,
    }),
  },
};

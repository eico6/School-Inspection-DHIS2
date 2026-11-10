// Saves one new inspection. Run with mutate({ event }) where event comes from
// buildEvent(). Always read the import report in the response.
export const SUBMIT_INSPECTION = {
  resource: "tracker",
  type: "create",
  params: { async: false, importStrategy: "CREATE_AND_UPDATE" },
  data: ({ event }) => ({ events: [event] }),
};

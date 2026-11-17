export const SUBMIT_INSPECTION = {
  resource: "tracker",
  type: "create",
  params: { async: false, importStrategy: "CREATE_AND_UPDATE" },
  data: ({ event }) => ({ events: [event] }),
};

// The visit plan is one JSON document in the user's own data store
// (userDataStore), so every inspector has their own plan. The format is in
// utils/plans.js; the format and the reasons for not using scheduled events
// are in inspection-api-overview.md ("Visit plans").
const NAMESPACE = "school-inspection";
const KEY = "visit-plans";

// Answers 404 until the first visit has been planned.
export const PLANS_QUERY = {
  plans: { resource: `userDataStore/${NAMESPACE}/${KEY}` },
};

// PUT: creates the document the first time and replaces it afterwards.
export const SAVE_PLANS_MUTATION = {
  resource: `userDataStore/${NAMESPACE}`,
  id: KEY,
  type: "update",
  data: ({ document }) => document,
};

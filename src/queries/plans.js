const NAMESPACE = "school-inspection";
const KEY = "visit-plans";

export const PLANS_QUERY = {
  plans: { resource: `userDataStore/${NAMESPACE}/${KEY}` },
};

export const SAVE_PLANS_MUTATION = {
  resource: `userDataStore/${NAMESPACE}`,
  id: KEY,
  type: "update",
  data: ({ document }) => document,
};

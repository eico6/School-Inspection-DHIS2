// Shared helpers for inspection data. UIDs and rules live here only.

// School Inspection event program (see CLAUDE.md).
export const PROGRAM_ID = "UxK2o06ScIe";

// A school inspected within the last six months gets a follow-up suggested.
export const FOLLOW_UP_WINDOW_DAYS = 183;

const DAY_MS = 24 * 60 * 60 * 1000;

export const daysSince = (iso) =>
  Math.floor((Date.now() - new Date(iso).getTime()) / DAY_MS);

export const formatDate = (iso) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export const formatAgo = (days) => {
  if (days < 30) return "less than a month ago";
  const months = Math.floor(days / 30);
  return months === 1 ? "1 month ago" : `${months} months ago`;
};

// iso = date of the latest inspection, or undefined if never inspected.
export const suggestNextType = (iso) =>
  iso && daysSince(iso) <= FOLLOW_UP_WINDOW_DAYS ? "Follow-up" : "Routine";

// DHIS2 sends booleans as the strings "true" and "false".
export const formatValue = (value) => {
  if (value === "true") return "Yes";
  if (value === "false") return "No";
  return value;
};

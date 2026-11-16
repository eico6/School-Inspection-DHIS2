// UIDs that identify our setup in DHIS2 (see CLAUDE.md). Everything else about
// the inspection form (stage, questions, sections, answer options) is read
// from DHIS2 at run time, see queries/form.js.

// The one district this app works in, on purpose. The planner shows only the
// schools below it; the schools to inspect are added to it in DHIS2.
// Banjul district.
export const SCOPE_ID = "RlPlK44dtoo";

// School Inspection event program.
export const PROGRAM_ID = "UxK2o06ScIe";

// UIDs that identify our setup in DHIS2 (see CLAUDE.md). Everything else about
// the inspection form (stage, questions, sections, answer options) is read
// from DHIS2 at run time, see queries/form.js.

// The one district this app works in, on purpose. The planner shows only the
// schools below it; the schools to inspect are added to it in DHIS2.
// Banjul district.
export const SCOPE_ID = "RlPlK44dtoo";

// School Inspection event program.
export const PROGRAM_ID = "UxK2o06ScIe";

// School Inspection Recommendations event program: one event per
// recommendation. Its questions are read from the program at run time.
export const RECOMMENDATIONS_PROGRAM_ID = "UTyQNH9E9Hy";

// Questions that can be compared with the yearly school census, the baseline
// data set "EMIS Toolkit - Primary Tool" (x0V4c4DxJHE): { question: census
// data element }. The census also has classrooms, library and computer lab,
// but our schools have no values for them (checked 22 Nov 2026).
export const CENSUS_QUESTIONS = {
  I13NTyLrHBm: "n0wlUuIV7ff", // Toilets: toilet stances (boys, girls, special needs)
  StSl5ec9ROz: "jsIM64TwSUm", // Electricity
  I5QJq5pVF4N: "b0YUzqNJf5v", // Clean water: drinking water
  n9KwS4rY2HC: "v02n6FHpyKe", // Handwashing facility
};

// How many years back to look for the latest census value.
export const CENSUS_YEARS = 5;

// Number questions whose answer can't be more than another answer:
// { question: limit }. Classrooms clean and secure can't be more than the
// number of classrooms.
export const NOT_MORE_THAN = {
  XIgpDhDC4Ol: "ya5SyA5hej4",
};  

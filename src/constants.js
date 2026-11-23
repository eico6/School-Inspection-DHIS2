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
// but our schools have no values for them after 2020 (checked 23 Nov 2026).
export const CENSUS_QUESTIONS = {
  I13NTyLrHBm: "n0wlUuIV7ff", // Toilets: toilet stances (boys, girls, special needs)
  StSl5ec9ROz: "jsIM64TwSUm", // Electricity
  I5QJq5pVF4N: "b0YUzqNJf5v", // Clean water: drinking water
  n9KwS4rY2HC: "v02n6FHpyKe", // Handwashing facility
  Nvp4hIbXrzF: "Cm2qphUpUuS", // Computer lab: computers
};

// Questions where the census measures something a little different, so only
// one direction is worth pointing out: { question: direction }.
// "more": the answer is higher than the census (the census counts toilet
// stances, so more toilets than stances is unlikely; fewer is normal).
// "yes": the answer is Yes and the census has none (a computer lab without
// computers is unlikely; computers without a lab is normal).
export const CENSUS_DIRECTION = {
  I13NTyLrHBm: "more",
  Nvp4hIbXrzF: "yes",
};

// How many years back to look for the latest census value.
export const CENSUS_YEARS = 5;

// Number questions whose answer can't be more than another answer:
// { question: limit }. Classrooms clean and secure can't be more than the
// number of classrooms.
export const NOT_MORE_THAN = {
  XIgpDhDC4Ol: "ya5SyA5hej4",
};

// Number questions with a highest possible answer, to stop typing mistakes
// (500 for 50): { question: max }. Above it the answer must be corrected.
// About twice the highest value seen in the census and in earlier inspections
// in Banjul and Kanifing (classrooms at most 23, toilet stances at most 148;
// checked 23 Nov 2026).
export const MAX_ANSWER = {
  ya5SyA5hej4: 100, // Number of classrooms
  I13NTyLrHBm: 200, // Toilets
};

// Number questions with an unusually high answer: { question: limit }. Above
// it the inspector is asked to check the number, but can go on.
export const WARN_ABOVE = {
  ya5SyA5hej4: 40,
  I13NTyLrHBm: 50,
};

// How much a number may change since the last inspection before the inspector
// is asked to check it, as a share of the last answer: { question: share }.
// Other number questions: more than double or less than half. Classrooms
// seldom change, so 25 % is already a lot.
export const MAX_CHANGE = {
  ya5SyA5hej4: 0.25,
};

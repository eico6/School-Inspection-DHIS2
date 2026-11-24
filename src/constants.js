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

// The questions of the School Inspection program that the app's rules refer
// to, by name. DHIS2 has no tag that says "this is the electricity question",
// so the UIDs are listed here once; the rules below and in
// utils/schoolPriority.js use the names. A question that is "…Condition" is
// the condition rating asked when the facility exists.
export const QUESTION = {
  toilets: "I13NTyLrHBm",
  toiletsCondition: "IVFiIObhvFO",
  electricity: "StSl5ec9ROz",
  electricityCondition: "MH2eDd7qWxR",
  cleanWater: "I5QJq5pVF4N",
  cleanWaterCondition: "SGbTS4E9ou3",
  handwashing: "n9KwS4rY2HC",
  handwashingCondition: "ie3bFiVatHT",
  computerLab: "Nvp4hIbXrzF",
  computerLabCondition: "gzhjCMe7OyS",
  classrooms: "ya5SyA5hej4",
  cleanClassrooms: "XIgpDhDC4Ol",
  antiBullying: "nKaKsAC77ZF",
};

// Questions that can be compared with the yearly school census, the baseline
// data set "EMIS Toolkit - Primary Tool" (x0V4c4DxJHE): { question: census
// data element }. The census also has classrooms, library and computer lab,
// but our schools have no values for them after 2020 (checked 23 Nov 2026).
export const CENSUS_QUESTIONS = {
  [QUESTION.toilets]: "n0wlUuIV7ff", // Toilets: toilet stances (boys, girls, special needs)
  [QUESTION.electricity]: "jsIM64TwSUm", // Electricity
  [QUESTION.cleanWater]: "b0YUzqNJf5v", // Clean water: drinking water
  [QUESTION.handwashing]: "v02n6FHpyKe", // Handwashing facility
  [QUESTION.computerLab]: "Cm2qphUpUuS", // Computer lab: computers
};

// Questions where the census measures something a little different, so only
// one direction is worth pointing out: { question: direction }.
// "more": the answer is higher than the census (the census counts toilet
// stances, so more toilets than stances is unlikely; fewer is normal).
// "yes": the answer is Yes and the census has none (a computer lab without
// computers is unlikely; computers without a lab is normal).
export const CENSUS_DIRECTION = {
  [QUESTION.toilets]: "more",
  [QUESTION.computerLab]: "yes",
};

// How many years back to look for the latest census value.
export const CENSUS_YEARS = 5;

// Number questions whose answer can't be more than another answer:
// { question: limit }. Classrooms clean and secure can't be more than the
// number of classrooms.
export const NOT_MORE_THAN = {
  [QUESTION.cleanClassrooms]: QUESTION.classrooms,
};

// Number questions with a highest possible answer, to stop typing mistakes
// (500 for 50): { question: max }. Above it the answer must be corrected.
// About twice the highest value seen in the census and in earlier inspections
// in Banjul and Kanifing (classrooms at most 23, toilet stances at most 148;
// checked 23 Nov 2026).
export const MAX_ANSWER = {
  [QUESTION.classrooms]: 100, // Number of classrooms
  [QUESTION.toilets]: 200, // Toilets
};

// Number questions with an unusually high answer: { question: limit }. Above
// it the inspector is asked to check the number, but can go on.
export const WARN_ABOVE = {
  [QUESTION.classrooms]: 40,
  [QUESTION.toilets]: 50,
};

// How much a number may change since the last inspection before the inspector
// is asked to check it, as a share of the last answer: { question: share }.
// Other number questions: more than double or less than half. Classrooms
// seldom change, so 25 % is already a lot.
export const MAX_CHANGE = {
  [QUESTION.classrooms]: 0.25,
};

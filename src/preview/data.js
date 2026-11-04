// Fictional fixtures for the visual checkpoint. Replace with API data in later steps.
export const schools = [
  {
    id: "school-a",
    name: "School A",
    date: "14 Aug 2026",
    ago: "2 months ago",
    type: "Routine",
    suggested: "Follow-up",
  },
  {
    id: "school-b",
    name: "School B",
    date: "02 Feb 2026",
    ago: "8 months ago",
    type: "Follow-up",
    suggested: "Routine",
  },
  {
    id: "school-c",
    name: "School C",
    date: "21 Jun 2026",
    ago: "4 months ago",
    type: "Follow-up",
    suggested: "Follow-up",
  },
  {
    id: "school-d",
    name: "School D",
    date: null,
    ago: null,
    type: null,
    suggested: "Routine",
  },
  {
    id: "school-e",
    name: "School E",
    date: "30 Nov 2025",
    ago: "11 months ago",
    type: "Routine",
    suggested: "Routine",
  },
  {
    id: "school-f",
    name: "School F",
    date: "09 Sep 2026",
    ago: "6 weeks ago",
    type: "Routine",
    suggested: "Follow-up",
  },
];

export const sections = [
  {
    id: "administration",
    label: "Administration",
    fields: [
      {
        id: "antiBullying",
        label: "Anti-bullying policies and interventions availability",
        kind: "boolean",
        previous: "Yes",
      },
    ],
  },
  {
    id: "infrastructure",
    label: "Infrastructure",
    fields: [
      {
        id: "classrooms",
        label: "Number of classrooms",
        kind: "number",
        previous: "8",
      },
      {
        id: "cleanClassrooms",
        label: "Classrooms clean and secure",
        kind: "number",
        previous: "7",
      },
      {
        id: "electricity",
        label: "Electricity availability",
        kind: "boolean",
        previous: "Yes",
      },
      {
        id: "electricityCondition",
        label: "Electricity supply condition",
        kind: "rating",
        previous: "Good",
      },
      {
        id: "toilets",
        label: "Toilets for learners and teachers",
        kind: "number",
        previous: "3",
      },
      {
        id: "toiletCondition",
        label: "Toilets for learners and teachers condition",
        kind: "rating",
        previous: "Needs Improvement",
      },
      {
        id: "water",
        label: "Clean water availability",
        kind: "boolean",
        previous: "Yes",
      },
      {
        id: "waterCondition",
        label: "Clean water availability condition",
        kind: "rating",
        previous: "Good",
      },
      {
        id: "handwashing",
        label: "Handwashing facility available",
        kind: "boolean",
        previous: "Yes",
      },
      {
        id: "handwashingCondition",
        label: "Handwashing facility condition",
        kind: "rating",
        previous: "Good",
      },
    ],
  },
  {
    id: "resources",
    label: "Resources",
    fields: [
      {
        id: "library",
        label: "Library availability",
        kind: "boolean",
        previous: "Yes",
      },
      {
        id: "libraryCondition",
        label: "Library condition",
        kind: "rating",
        previous: "Needs Improvement",
      },
      {
        id: "computerLab",
        label: "Computer lab availability",
        kind: "boolean",
        previous: "No",
      },
      {
        id: "computerLabCondition",
        label: "Computer lab condition",
        kind: "rating",
        previous: "—",
      },
      {
        id: "playground",
        label: "Playground availability",
        kind: "boolean",
        previous: "Yes",
      },
      {
        id: "playgroundCondition",
        label: "Playground condition",
        kind: "rating",
        previous: "Good",
      },
    ],
  },
];
export const previousRecommendations = [
  {
    id: "example-1",
    text: "Repair the leaking roof in classroom block B",
    status: "NOT STARTED",
  },
  { id: "example-2", text: "Repair the library roof", status: "NOT STARTED" },
  { id: "example-3", text: "Replace the broken latrine door", status: "DONE" },
];
export const newRecommendations = [
  {
    id: "new-example-1",
    text: "Provide soap at the handwashing facilities",
    status: "NOT STARTED",
  },
  {
    id: "new-example-2",
    text: "Repair the playground fence",
    status: "NOT STARTED",
  },
];
export const ratings = [
  "Inadequate",
  "Needs Improvement",
  "Good",
  "Outstanding",
];

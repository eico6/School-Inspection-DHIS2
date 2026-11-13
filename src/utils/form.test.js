import {
  buildForm,
  formatAnswer,
  isAnswered,
  isKnownAnswer,
  needsFollowUp,
  pointsToFollowUp,
  sections,
} from "./form";
import { PROGRAM } from "./testData";

const form = buildForm(PROGRAM);
const field = (id) =>
  form.sections
    .flatMap((section) => section.fields)
    .find((item) => item.id === id);

// The program as DHIS2 would return it with one question the app does not know.
const withQuestion = (dataElement) =>
  buildForm({
    programStages: [
      {
        programStageDataElements: [
          ...PROGRAM.programStages[0].programStageDataElements,
          { dataElement },
        ],
      },
    ],
  });

describe("buildForm", () => {
  it("is the app's own form when DHIS2 has no other questions", () => {
    expect(form.sections).toBe(sections);
    expect(form.sections.map((section) => section.label)).toEqual([
      "Administration",
      "Infrastructure",
      "Resources",
    ]);
  });

  it("leaves out the inspection type: it is not an answer", () => {
    expect(field("H3KCOzXt2GQ")).toBeUndefined();
  });

  it("shows a question it does not know under Other questions", () => {
    const extended = withQuestion({
      id: "newQuestion",
      displayName: "SI - Staff room available",
      valueType: "BOOLEAN",
    });
    const other = extended.sections[extended.sections.length - 1];
    expect(other.label).toBe("Other questions");
    expect(other.fields).toEqual([
      {
        id: "newQuestion",
        label: "Staff room available",
        kind: "boolean",
        unknown: true,
        options: undefined,
      },
    ]);
    expect(extended.sections).toHaveLength(sections.length + 1);
  });

  it("reads the answer choices of a question it does not know from DHIS2", () => {
    const extended = withQuestion({
      id: "ownership",
      displayName: "SI - Ownership",
      valueType: "TEXT",
      optionSet: {
        id: "someOptionSet",
        options: [
          { code: "PUBLIC", displayName: "Public" },
          { code: "PRIVATE", displayName: "Private" },
        ],
      },
    });
    const [ownership] = extended.sections[extended.sections.length - 1].fields;
    expect(ownership.kind).toBe("choice");
    expect(formatAnswer(ownership, "PRIVATE")).toBe("Private");
    expect(isKnownAnswer(ownership, "CHURCH")).toBe(false);
  });

  it("is the app's own form when the program could not be read", () => {
    expect(buildForm(undefined).sections).toBe(sections);
  });
});

describe("formatAnswer", () => {
  it("shows yes/no, rating names and numbers", () => {
    expect(formatAnswer(field("Y6DQqwTdhiZ"), "true")).toBe("Yes");
    expect(formatAnswer(field("Y6DQqwTdhiZ"), "false")).toBe("No");
    expect(formatAnswer(field("IAomDvMcUDr"), "2")).toBe("Needs Improvement");
    expect(formatAnswer(field("ya5SyA5hej4"), "20")).toBe("20");
  });

  it("shows a dash when the question was not answered", () => {
    expect(formatAnswer(field("ya5SyA5hej4"), undefined)).toBe("—");
    expect(formatAnswer(field("ya5SyA5hej4"), "")).toBe("—");
    expect(isAnswered(undefined)).toBe(false);
    expect(isAnswered("")).toBe(false);
  });

  it("keeps zero: it is an answer", () => {
    expect(formatAnswer(field("I13NTyLrHBm"), "0")).toBe("0");
    expect(isAnswered("0")).toBe(true);
  });
});

describe("isKnownAnswer", () => {
  it("spots a rating that is not on the scale", () => {
    expect(isKnownAnswer(field("IAomDvMcUDr"), "5")).toBe(false);
    expect(isKnownAnswer(field("IAomDvMcUDr"), "4")).toBe(true);
  });

  it("accepts any answer to a question without choices, and no answer", () => {
    expect(isKnownAnswer(field("ya5SyA5hej4"), "20")).toBe(true);
    expect(isKnownAnswer(field("IAomDvMcUDr"), undefined)).toBe(true);
  });

  it("shows an unknown rating as it was recorded, without a follow-up point", () => {
    expect(formatAnswer(field("IAomDvMcUDr"), "5")).toBe("5");
    expect(needsFollowUp(field("IAomDvMcUDr"), "5")).toBe(false);
  });
});

describe("needsFollowUp", () => {
  it("flags missing facilities and low ratings", () => {
    expect(needsFollowUp(field("Y6DQqwTdhiZ"), "false")).toBe(true);
    expect(needsFollowUp(field("IAomDvMcUDr"), "1")).toBe(true);
    expect(needsFollowUp(field("IAomDvMcUDr"), "2")).toBe(true);
  });

  it("does not flag good answers, numbers or unanswered questions", () => {
    expect(needsFollowUp(field("Y6DQqwTdhiZ"), "true")).toBe(false);
    expect(needsFollowUp(field("IAomDvMcUDr"), "3")).toBe(false);
    // "2" toilets is a count, not a rating.
    expect(needsFollowUp(field("I13NTyLrHBm"), "2")).toBe(false);
    expect(needsFollowUp(field("IAomDvMcUDr"), undefined)).toBe(false);
  });

  it("does not judge a question the app does not know", () => {
    const extended = withQuestion({
      id: "incidents",
      displayName: "SI - Incidents of violence reported",
      valueType: "BOOLEAN",
    });
    const [incidents] = extended.sections[extended.sections.length - 1].fields;
    // "No" is the good answer here; the app cannot know that.
    expect(needsFollowUp(incidents, "false")).toBe(false);
    expect(pointsToFollowUp(extended, { incidents: "false" })).toEqual([]);
  });
});

describe("pointsToFollowUp", () => {
  it("lists the points in the order of the form", () => {
    expect(
      pointsToFollowUp(form, {
        IAomDvMcUDr: "1",
        nKaKsAC77ZF: "false",
        ya5SyA5hej4: "2",
        Y6DQqwTdhiZ: "true",
      }),
    ).toEqual([
      {
        id: "nKaKsAC77ZF",
        label: "Anti-bullying policies and interventions availability",
        answer: "No",
      },
      { id: "IAomDvMcUDr", label: "Library condition", answer: "Inadequate" },
    ]);
  });

  it("uses the app's own form while the one from DHIS2 is not loaded", () => {
    expect(
      pointsToFollowUp(null, { IAomDvMcUDr: "1" }).map((item) => item.label),
    ).toEqual(["Library condition"]);
  });
});

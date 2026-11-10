import {
  answerText,
  buildForm,
  isKnownAnswer,
  needsFollowUp,
  pointsToFollowUp,
} from "./form";
import { PROGRAM } from "./testData";

const form = buildForm(PROGRAM);
const field = (id) => form.fields.get(id);

describe("buildForm", () => {
  it("groups the questions like the paper form", () => {
    expect(
      form.sections.map((section) => [
        section.label,
        section.fields.map((item) => item.label),
      ]),
    ).toEqual([
      [
        "Administration",
        ["Anti-bullying policies and interventions availability"],
      ],
      [
        "Infrastructure",
        ["Number of classrooms", "Toilets for learners and teachers"],
      ],
      ["Resources", ["Library availability", "Library condition"]],
    ]);
  });

  it("leaves out the inspection type: it is not an answer", () => {
    expect(form.fields.has("H3KCOzXt2GQ")).toBe(false);
  });

  it("shows a question it does not know under Other questions", () => {
    const extended = buildForm({
      programStages: [
        {
          programStageDataElements: [
            ...PROGRAM.programStages[0].programStageDataElements,
            {
              dataElement: {
                id: "newQuestion",
                displayName: "SI - Staff room available",
                valueType: "BOOLEAN",
              },
            },
          ],
        },
      ],
    });
    const other = extended.sections[extended.sections.length - 1];
    expect(other.label).toBe("Other questions");
    expect(other.fields.map((item) => item.label)).toEqual([
      "Staff room available",
    ]);
  });

  it("gives an empty form when the program could not be read", () => {
    expect(buildForm(undefined).sections).toEqual([]);
  });
});

describe("answerText", () => {
  it("shows yes/no, rating names and numbers", () => {
    expect(answerText(field("Y6DQqwTdhiZ"), "true")).toBe("Yes");
    expect(answerText(field("Y6DQqwTdhiZ"), "false")).toBe("No");
    expect(answerText(field("IAomDvMcUDr"), "2")).toBe("Needs Improvement");
    expect(answerText(field("ya5SyA5hej4"), "20")).toBe("20");
  });

  it("returns null when the question was not answered", () => {
    expect(answerText(field("ya5SyA5hej4"), undefined)).toBeNull();
    expect(answerText(field("ya5SyA5hej4"), "")).toBeNull();
  });

  it("keeps zero: it is an answer", () => {
    expect(answerText(field("I13NTyLrHBm"), "0")).toBe("0");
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
    expect(answerText(field("IAomDvMcUDr"), "5")).toBe("5");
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

  it("is empty without a form", () => {
    expect(pointsToFollowUp(null, { IAomDvMcUDr: "1" })).toEqual([]);
  });
});

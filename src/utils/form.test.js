import {
  buildForm,
  formatAnswer,
  isAnswered,
  needsFollowUp,
  pointsToFollowUp,
} from "./form";
import { PROGRAM } from "./testData";

const form = buildForm(PROGRAM);
const field = (id) =>
  form.sections
    .flatMap((section) => section.fields)
    .find((item) => item.id === id);

describe("buildForm", () => {
  it("reads the sections and the questions from DHIS2", () => {
    expect(form.stageId).toBe("eJiBjm9Rl7E");
    expect(form.typeElementId).toBe("hf7hPfFGfch");
    expect(form.sections.map((section) => section.label)).toEqual([
      "Administration",
      "Infrastructure",
      "Resources",
    ]);
    expect(field("Y6DQqwTdhiZ").label).toBe("Library availability");
  });

  it("leaves out the inspection type: it is not an answer", () => {
    expect(field("hf7hPfFGfch")).toBeUndefined();
  });

  it("links a condition rating to the question before it", () => {
    expect(field("IAomDvMcUDr")).toMatchObject({
      kind: "choice",
      dependsOn: "Y6DQqwTdhiZ",
    });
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

  it("shows a rating that is not on the scale as it was recorded", () => {
    expect(formatAnswer(field("IAomDvMcUDr"), "5")).toBe("5");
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
    expect(needsFollowUp(field("IAomDvMcUDr"), "5")).toBe(false);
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

  it("finds none while the form is not loaded", () => {
    expect(pointsToFollowUp(null, { IAomDvMcUDr: "1" })).toEqual([]);
  });
});

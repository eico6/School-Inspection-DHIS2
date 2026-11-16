import {
  followUpDeadline,
  inspectionTypeOf,
  suggestNextType,
  toHistoryEntry,
} from "./inspection";
import { inspection } from "./testData";

// The Inspection Type question, as buildForm finds it in the program.
const TYPE = "hf7hPfFGfch";

describe("the six-month follow-up window", () => {
  it("ends 183 days after the inspection", () => {
    expect(followUpDeadline("2026-09-15T09:00:00.000")).toBe("2027-03-17");
    expect(followUpDeadline("2026-09-15")).toBe("2027-03-17");
  });

  it("suggests a follow-up inside the window and a routine inspection after it", () => {
    const last = "2026-09-15T09:00:00.000";
    expect(suggestNextType(last, "2026-11-10")).toBe("Follow-up");
    expect(suggestNextType(last, "2027-03-17")).toBe("Follow-up");
    expect(suggestNextType(last, "2027-03-18")).toBe("Routine");
  });

  it("suggests a routine inspection for a school that was never inspected", () => {
    expect(suggestNextType(null, "2026-11-10")).toBe("Routine");
    expect(suggestNextType(undefined)).toBe("Routine");
  });
});

describe("inspectionTypeOf", () => {
  it("reads the answer to the Inspection Type question", () => {
    expect(
      inspectionTypeOf(
        inspection("e", "s", "2026-11-01", { hf7hPfFGfch: "FOLLOWUP_INSPECTION" }),
        TYPE,
      ),
    ).toBe("Follow-up");
    expect(
      inspectionTypeOf(
        inspection("e", "s", "2026-11-01", {
          hf7hPfFGfch: "ROUTINE_INSPECTION",
        }),
        TYPE,
      ),
    ).toBe("Routine");
  });

  it("is unknown while the form is not loaded", () => {
    expect(
      inspectionTypeOf(
        inspection("e", "s", "2026-11-01", { hf7hPfFGfch: "ROUTINE_INSPECTION" }),
      ),
    ).toBeNull();
  });

  it("is unknown when the type was never recorded", () => {
    expect(inspectionTypeOf(inspection("e", "s", "2026-11-01"), TYPE)).toBeNull();
    expect(inspectionTypeOf({ event: "e" }, TYPE)).toBeNull();
    expect(
      inspectionTypeOf(
        inspection("e", "s", "2026-11-01", { hf7hPfFGfch: "SOMETHING_ELSE" }),
        TYPE,
      ),
    ).toBeNull();
  });
});

describe("toHistoryEntry", () => {
  const entry = toHistoryEntry({
    ...inspection(
      "e1",
      "s",
      "2026-09-15T09:00:00.000",
      {
        ya5SyA5hej4: "20",
        Y6DQqwTdhiZ: "true",
        hf7hPfFGfch: "ROUTINE_INSPECTION",
      },
      [
        "[REC id=r1 status=NOT_STARTED] Repair the library roof.",
        "Head teacher was absent",
      ],
    ),
    status: "ACTIVE",
  }, TYPE);

  it("keeps the answers by question", () => {
    expect(entry.values).toMatchObject({
      ya5SyA5hej4: "20",
      Y6DQqwTdhiZ: "true",
    });
  });

  it("reads the recommendations and the type", () => {
    expect(entry.recommendations.map((rec) => rec.text)).toEqual([
      "Repair the library roof.",
    ]);
    expect(entry.type).toBe("Routine");
  });

  it("can be searched by comment and recommendation text", () => {
    expect(entry.searchText).toContain("head teacher was absent");
    expect(entry.searchText).toContain("repair the library roof");
  });
});

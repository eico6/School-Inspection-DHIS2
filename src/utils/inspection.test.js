import {
  followUpDeadline,
  inspectionTypeOf,
  suggestNextType,
  toHistoryEntry,
} from "./inspection";
import { inspection } from "./testData";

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
        inspection("e", "s", "2026-11-01", { H3KCOzXt2GQ: "FOLLOW_UP" }),
      ),
    ).toBe("Follow-up");
    expect(
      inspectionTypeOf(
        inspection("e", "s", "2026-11-01", {
          H3KCOzXt2GQ: "ROUTINE_INSPECTION",
        }),
      ),
    ).toBe("Routine");
  });

  it("falls back to the type note of older inspections", () => {
    expect(
      inspectionTypeOf(
        inspection("e", "s", "2026-11-01", {}, ["[INSPECTION type=FOLLOW_UP]"]),
      ),
    ).toBe("Follow-up");
  });

  it("prefers the answer when both are present", () => {
    expect(
      inspectionTypeOf(
        inspection("e", "s", "2026-11-01", { H3KCOzXt2GQ: "FOLLOW_UP" }, [
          "[INSPECTION type=ROUTINE]",
        ]),
      ),
    ).toBe("Follow-up");
  });

  it("is unknown when the type was never recorded", () => {
    expect(inspectionTypeOf(inspection("e", "s", "2026-11-01"))).toBeNull();
    expect(inspectionTypeOf({ event: "e" })).toBeNull();
  });
});

describe("toHistoryEntry", () => {
  const entry = toHistoryEntry({
    ...inspection(
      "e1",
      "s",
      "2026-09-15T09:00:00.000",
      { ya5SyA5hej4: "20", Y6DQqwTdhiZ: "true" },
      [
        "[INSPECTION type=ROUTINE]",
        "[REC id=r1 status=NOT_STARTED] Repair the library roof.",
        "Head teacher was absent",
      ],
    ),
    status: "ACTIVE",
  });

  it("keeps the answers by question", () => {
    expect(entry.answers).toEqual({ ya5SyA5hej4: "20", Y6DQqwTdhiZ: "true" });
  });

  it("separates comments from the app's own notes", () => {
    expect(entry.comments.map((comment) => comment.text)).toEqual([
      "Head teacher was absent",
    ]);
    expect(entry.recommendations.map((rec) => rec.text)).toEqual([
      "Repair the library roof.",
    ]);
    expect(entry.type).toBe("Routine");
  });

  it("tells an inspection that was never completed apart", () => {
    expect(entry.completed).toBe(false);
    expect(
      toHistoryEntry(inspection("e2", "s", "2026-09-15T09:00:00.000"))
        .completed,
    ).toBe(true);
  });

  it("can be searched by comment and recommendation text", () => {
    expect(entry.searchText).toContain("head teacher was absent");
    expect(entry.searchText).toContain("repair the library roof");
  });
});

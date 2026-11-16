import { buildForm } from "./form";
import { buildSchools } from "./schools";
import { PROGRAM, inspection } from "./testData";

const form = buildForm(PROGRAM);
const AREAS = [
  { id: "banjul", displayName: "Banjul" },
  { id: "kanifing", displayName: "Kanifing" },
];

const unit = (id, displayName, district, changes = {}) => ({
  id,
  displayName,
  openingDate: "1970-01-01T00:00:00.000",
  parent: { displayName: district, parent: { displayName: "Region 1" } },
  ...changes,
});

// The schools below are built when this file loads, so "today" is fixed here
// and not in beforeAll.
jest.useFakeTimers();
jest.setSystemTime(new Date(2026, 10, 10, 12));
afterAll(() => jest.useRealTimers());

// Every school below is assigned to the program except schoolX.
const ASSIGNED = {
  organisationUnits: [{ id: "schoolA" }, { id: "schoolB" }, { id: "schoolJ" }],
};

const data = {
  programUnits: ASSIGNED,
  schools0: {
    organisationUnits: [
      unit("schoolB", "Bethel LBS", "Banjul"),
      unit("schoolA", "Albion LBS", "Banjul", {
        closedDate: "2026-08-31T00:00:00.000",
        geometry: { type: "Point", coordinates: [-16.574006, 13.452541] },
      }),
    ],
  },
  events0: {
    events: [
      inspection("b2", "schoolB", "2026-09-15T09:00:00.000", {
        Y6DQqwTdhiZ: "false",
        IAomDvMcUDr: "2",
        ya5SyA5hej4: "18",
        hf7hPfFGfch: "FOLLOWUP_INSPECTION",
      }),
      inspection(
        "b1",
        "schoolB",
        "2025-12-15T00:00:00.000",
        { IAomDvMcUDr: "1" },
        ["[REC id=r1 status=NOT_STARTED] Repair the library roof."],
      ),
    ],
  },
  schools1: {
    organisationUnits: [
      unit("schoolX", "Not Assigned LBS", "Kanifing"),
      unit("schoolJ", "Jambalaya", "Kanifing", {
        openingDate: "2024-10-09T00:00:00.000",
      }),
      // The areas overlap: the same school and inspection come back twice.
      unit("schoolB", "Bethel LBS", "Banjul"),
    ],
  },
  events1: {
    events: [
      inspection("b2", "schoolB", "2026-09-15T09:00:00.000", {
        IAomDvMcUDr: "2",
      }),
    ],
  },
};

const schools = buildSchools(AREAS, data, form);
const byId = (id) => schools.find((school) => school.id === id);

describe("buildSchools", () => {
  it("lists every school once, A to Z", () => {
    expect(schools.map((school) => school.name)).toEqual([
      "Albion LBS",
      "Bethel LBS",
      "Jambalaya",
    ]);
  });

  it("describes the latest inspection of a school", () => {
    expect(byId("schoolB")).toMatchObject({
      areaId: "banjul",
      lastIso: "2026-09-15T09:00:00.000",
      ago: "8 weeks ago",
      type: "Follow-up",
      suggested: "Follow-up",
      inspectionCount: 2,
    });
  });

  it("takes the points to follow up from the latest inspection only", () => {
    expect(byId("schoolB").points.map((item) => item.label)).toEqual([
      "Library availability",
      "Library condition",
    ]);
    // The open recommendation belongs to the older inspection.
    expect(byId("schoolB").openRecommendations).toBe(0);
  });

  it("keeps the inspections oldest first", () => {
    expect(byId("schoolB").inspections).toEqual([
      { id: "b1", iso: "2025-12-15T00:00:00.000" },
      { id: "b2", iso: "2026-09-15T09:00:00.000" },
    ]);
  });

  it("describes a school that was never inspected", () => {
    expect(byId("schoolJ")).toMatchObject({
      lastIso: null,
      date: null,
      type: null,
      suggested: "Routine",
      inspectionCount: 0,
      points: [],
      inspections: [],
    });
  });

  it("knows where a school is", () => {
    expect(byId("schoolA").location).toBe("Banjul, Region 1");
    expect(byId("schoolA").coordinates).toEqual({
      lat: 13.452541,
      lng: -16.574006,
    });
    expect(byId("schoolB").coordinates).toBeNull();
  });

  it("reads the opening and closing dates, ignoring the 1970 placeholder", () => {
    expect(byId("schoolJ").opened).toBe("2024-10-09");
    expect(byId("schoolA").opened).toBeNull();
    expect(byId("schoolA").closed).toBe("2026-08-31");
    expect(byId("schoolB").closed).toBeNull();
  });

  it("shows only the schools the inspection program is assigned to", () => {
    expect(byId("schoolX")).toBeUndefined();
    expect(byId("schoolJ").canInspect).toBe(true);
  });

  it("shows every school, none ready to inspect, when the list is missing", () => {
    const [school] = buildSchools(
      [AREAS[0]],
      { schools0: { organisationUnits: [unit("s", "School", "Banjul")] } },
      form,
    );
    expect(school.canInspect).toBe(false);
  });

  it("counts the open recommendations of the latest inspection", () => {
    const [school] = buildSchools(
      [AREAS[0]],
      {
        programUnits: { organisationUnits: [{ id: "s" }] },
        schools0: { organisationUnits: [unit("s", "School", "Banjul")] },
        events0: {
          events: [
            inspection("e", "s", "2026-10-01T00:00:00.000", {}, [
              "[REC id=r1 status=NOT_STARTED] Repair the library roof.",
              "[REC id=r2 status=NOT_STARTED] Provide soap.",
              "[REC id=r2 status=DONE] Provide soap.",
            ]),
          ],
        },
      },
      form,
    );
    expect(school.openRecommendations).toBe(1);
  });
});

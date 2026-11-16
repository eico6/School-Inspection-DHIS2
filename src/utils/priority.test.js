import {
  buildPlanner,
  byVisitPriority,
  countReasons,
  sortSchools,
  isClosed,
  isNewSchool,
  visitNeed,
} from "./priority";

const TODAY = "2026-11-10";

// A school as buildSchools returns it; only what the priority rules read.
const school = (name, changes = {}) => ({
  id: name,
  name,
  lastIso: null,
  ago: null,
  opened: null,
  closed: null,
  points: [],
  openRecommendations: 0,
  inspections: [],
  ...changes,
});

const inspected = (name, iso, changes = {}) =>
  school(name, {
    lastIso: iso,
    ago: "some time ago",
    inspections: [{ id: name + "-event", iso }],
    ...changes,
  });

const point = {
  id: "IAomDvMcUDr",
  label: "Library condition",
  answer: "Inadequate",
};

describe("visitNeed", () => {
  it("never inspected", () => {
    expect(visitNeed(school("A"), null, TODAY)).toMatchObject({
      reason: "never",
      detail: "No inspection on record",
    });
  });

  it("never inspected and newly opened", () => {
    const need = visitNeed(school("A", { opened: "2024-10-09" }), null, TODAY);
    expect(need.reason).toBe("never");
    expect(need.detail).toMatch(/^New school, opened Oct 2024$/);
  });

  it("follow-up due: inspected in the last 6 months with points to follow up", () => {
    const need = visitNeed(
      inspected("A", "2026-09-15T09:00:00.000", { points: [point] }),
      null,
      TODAY,
    );
    expect(need.reason).toBe("followUp");
    expect(need.detail).toBe("1 point to follow up");
    expect(need.note).toMatch(/^Follow up by 17 Mar 2027 \(in 127 days\)$/);
  });

  it("counts open recommendations as points to follow up", () => {
    const need = visitNeed(
      inspected("A", "2026-09-15T09:00:00.000", {
        points: [point],
        openRecommendations: 2,
      }),
      null,
      TODAY,
    );
    expect(need.detail).toBe("3 points to follow up");
  });

  it("up to date: inspected in the last 6 months, nothing to follow up", () => {
    const need = visitNeed(
      inspected("A", "2026-09-15T09:00:00.000"),
      null,
      TODAY,
    );
    expect(need.reason).toBe("upToDate");
    expect(need.note).toMatch(/^Routine inspection from 18 Mar 2027$/);
  });

  it("keeps the follow-up window open on its last day, and closes it the day after", () => {
    const visited = inspected("A", "2026-09-15T09:00:00.000", {
      points: [point],
    });
    expect(visitNeed(visited, null, "2027-03-17").reason).toBe("followUp");
    expect(visitNeed(visited, null, "2027-03-18").reason).toBe("routine");
  });

  it("routine due: last inspected more than 6 months ago", () => {
    expect(
      visitNeed(
        inspected("A", "2025-12-15T00:00:00.000", { ago: "10 months ago" }),
        null,
        TODAY,
      ),
    ).toMatchObject({
      reason: "routine",
      detail: "Last inspected 10 months ago",
    });
  });

  it("a missed visit comes before the school's own reason", () => {
    const need = visitNeed(school("A"), { date: "2026-11-06" }, TODAY);
    expect(need.reason).toBe("missed");
    expect(need.detail).toMatch(/^Was planned for 06 Nov 2026$/);
  });

  it("a closed school is closed, whatever else is true", () => {
    const closed = inspected("A", "2026-09-15T09:00:00.000", {
      closed: "2026-08-31",
      points: [point],
    });
    expect(visitNeed(closed, { date: "2026-11-06" }, TODAY).reason).toBe(
      "closed",
    );
  });

  it("a school that closes later is not closed yet", () => {
    const closing = school("A", { closed: "2026-12-31" });
    expect(visitNeed(closing, null, TODAY).reason).toBe("never");
    expect(isClosed(closing, TODAY)).toBe(false);
    expect(isClosed(closing, "2026-12-31")).toBe(true);
    expect(isClosed(school("B"), TODAY)).toBe(false);
  });
});

describe("isNewSchool", () => {
  it("is true for three years after the opening date", () => {
    expect(isNewSchool({ opened: "2024-10-09" }, TODAY)).toBe(true);
    expect(isNewSchool({ opened: "2023-11-01" }, TODAY)).toBe(false);
    expect(isNewSchool({ opened: null }, TODAY)).toBe(false);
  });
});

describe("the order of the school list", () => {
  const rows = (schools, plans = []) =>
    buildPlanner(schools, plans, TODAY).schools.map(
      (item) => item.name + ":" + item.need.reason,
    );

  it("goes missed, planned, follow-up, never, routine, up to date, closed", () => {
    const plans = [
      { id: "p", schoolId: "Missed", date: "2026-11-06", status: "PLANNED" },
      {
        id: "q",
        schoolId: "Planned",
        date: "2026-11-20",
        type: "Routine",
        lastInspectionAt: "2026-09-15T09:00:00.000",
        status: "PLANNED",
      },
    ];
    expect(
      rows(
        [
          school("Closed", { closed: "2026-08-31" }),
          inspected("UpToDate", "2026-09-15T09:00:00.000"),
          inspected("Routine", "2025-12-15T00:00:00.000"),
          school("Never"),
          inspected("FollowUp", "2026-09-15T09:00:00.000", {
            points: [point],
          }),
          school("Missed"),
          inspected("Planned", "2026-09-15T09:00:00.000"),
        ],
        plans,
      ),
    ).toEqual([
      "Missed:missed",
      "Planned:planned",
      "FollowUp:followUp",
      "Never:never",
      "Routine:routine",
      "UpToDate:upToDate",
      "Closed:closed",
    ]);
  });

  it("puts the follow-up window that closes first on top", () => {
    expect(
      rows([
        inspected("Later", "2026-10-20T00:00:00.000", { points: [point] }),
        inspected("Sooner", "2026-08-01T00:00:00.000", { points: [point] }),
      ]),
    ).toEqual(["Sooner:followUp", "Later:followUp"]);
  });

  it("puts new schools first among the never inspected, then A to Z", () => {
    expect(
      rows([
        school("Beta"),
        school("Alpha"),
        school("Zulu", { opened: "2024-10-09" }),
      ]),
    ).toEqual(["Zulu:never", "Alpha:never", "Beta:never"]);
  });

  it("puts the longest wait first among routine inspections", () => {
    expect(
      rows([
        inspected("Recent", "2026-03-01T00:00:00.000"),
        inspected("LongAgo", "2025-03-17T00:00:00.000"),
      ]),
    ).toEqual(["LongAgo:routine", "Recent:routine"]);
  });
});

describe("buildPlanner", () => {
  it("shows the next planned visit of a school", () => {
    const { schools } = buildPlanner(
      [school("A")],
      [
        { id: "later", schoolId: "A", date: "2026-12-01", status: "PLANNED" },
        { id: "sooner", schoolId: "A", date: "2026-11-14", status: "PLANNED" },
      ],
      TODAY,
    );
    expect(schools[0].nextVisit.id).toBe("sooner");
  });

  it("puts the soonest planned visit first", () => {
    const plan = (id, date) => ({
      id,
      schoolId: id,
      date,
      type: "Routine",
      status: "PLANNED",
    });
    const { schools } = buildPlanner(
      [school("Later"), school("Sooner")],
      [plan("Later", "2026-12-01"), plan("Sooner", "2026-11-14")],
      TODAY,
    );
    expect(schools.map((item) => item.name + ":" + item.need.reason)).toEqual(
      ["Sooner:planned", "Later:planned"],
    );
  });
});

describe("a planned visit", () => {
  it("is the reason to visit of an up-to-date school", () => {
    const { schools } = buildPlanner(
      [inspected("A", "2026-09-15T09:00:00.000")],
      [
        {
          id: "p",
          schoolId: "A",
          date: "2026-11-14",
          type: "Follow-up",
          lastInspectionAt: "2026-09-15T09:00:00.000",
          status: "PLANNED",
        },
      ],
      TODAY,
    );
    expect(schools[0].need).toMatchObject({
      reason: "planned",
      detail: "Follow-up planned",
    });
  });

  it("stops calling a visit missed once the school is planned again", () => {
    const { schools, plans } = buildPlanner(
      [school("A")],
      [
        { id: "old", schoolId: "A", date: "2026-11-06", status: "PLANNED" },
        { id: "new", schoolId: "A", date: "2026-11-14", status: "PLANNED" },
      ],
      TODAY,
    );
    expect(schools[0].need.reason).toBe("planned");
    expect(schools[0].missedVisit).toBeNull();
    // The old visit is still listed as missed in the inspection plan.
    expect(plans.find((item) => item.id === "old").state).toBe("missed");
  });

  it("marks a planned visit completed once the school has been inspected", () => {
    const { schools, plans } = buildPlanner(
      [inspected("A", "2026-11-09T00:00:00.000")],
      [{ id: "p", schoolId: "A", date: "2026-11-06", status: "PLANNED" }],
      TODAY,
    );
    expect(plans[0].state).toBe("completed");
    expect(schools[0].need.reason).toBe("upToDate");
  });

  it("leaves out visits to schools that are no longer assigned", () => {
    const { plans } = buildPlanner(
      [school("A")],
      [
        { id: "mine", schoolId: "A", date: "2026-11-14", status: "PLANNED" },
        { id: "gone", schoolId: "Z", date: "2026-11-14", status: "PLANNED" },
      ],
      TODAY,
    );
    expect(plans.map((item) => item.id)).toEqual(["mine"]);
  });

  it("counts schools per reason", () => {
    const { schools } = buildPlanner(
      [school("A"), school("B"), inspected("C", "2025-12-15T00:00:00.000")],
      [],
      TODAY,
    );
    expect(countReasons(schools)).toEqual({
      all: 3,
      missed: 0,
      planned: 0,
      followUp: 0,
      never: 2,
      routine: 1,
      upToDate: 0,
      closed: 0,
    });
  });

  it("sorts by school name, last inspection or priority, both ways", () => {
    const { schools } = buildPlanner(
      [
        inspected("Old", "2025-01-01T00:00:00.000"),
        school("Never"),
        inspected("Recent", "2026-10-01T00:00:00.000"),
      ],
      [],
      TODAY,
    );
    const names = (key, direction) =>
      sortSchools(schools, { key, direction }).map((item) => item.name);
    expect(names("school", "asc")).toEqual(["Never", "Old", "Recent"]);
    expect(names("school", "desc")).toEqual(["Recent", "Old", "Never"]);
    expect(names("last", "asc")).toEqual(["Never", "Old", "Recent"]);
    expect(names("last", "desc")).toEqual(["Recent", "Old", "Never"]);
    expect(names("priority", "asc")).toEqual(schools.map((item) => item.name));
    expect(names("priority", "desc")).toEqual(
      schools.map((item) => item.name).reverse(),
    );
  });

  it("sorts with byVisitPriority", () => {
    const { schools } = buildPlanner([school("B"), school("A")], [], TODAY);
    expect([...schools].sort(byVisitPriority)).toEqual(schools);
  });
});

import {
  isTimePassed,
  addDays,
  describeWhen,
  displayWhen,
  explainProblem,
  fromDocument,
  groupPlans,
  newPlan,
  planState,
  resolvePlans,
  toDocument,
  visitsBySchool,
} from "./plans";

const TODAY = "2026-11-10";

const plan = (id, schoolId, date, changes = {}) => ({
  id,
  schoolId,
  date,
  time: "",
  type: "Routine",
  note: "",
  status: "PLANNED",
  lastInspectionAt: null,
  rescheduleCount: 0,
  ...changes,
});

const inspections = (entries) => new Map(Object.entries(entries));

describe("dates", () => {
  it("adds calendar days across a month and a year end", () => {
    expect(addDays(1, new Date(2026, 10, 30))).toBe("2026-12-01");
    expect(addDays(183, new Date(2026, 8, 15))).toBe("2027-03-17");
    expect(addDays(-1, new Date(2027, 0, 1))).toBe("2026-12-31");
  });

  it("describes a day relative to today", () => {
    expect(describeWhen("2026-11-10", TODAY)).toBe("today");
    expect(describeWhen("2026-11-11", TODAY)).toBe("tomorrow");
    expect(describeWhen("2026-11-09", TODAY)).toBe("yesterday");
    expect(describeWhen("2026-11-20", TODAY)).toBe("in 10 days");
    expect(describeWhen("2026-11-06", TODAY)).toBe("4 days ago");
  });

  it("shows the time only when one was planned", () => {
    expect(displayWhen({ date: "2026-11-14", time: "09:00" })).toMatch(
      /^14 Nov 2026 · 09:00$/,
    );
    expect(displayWhen({ date: "2026-11-14", time: "" })).toBe("14 Nov 2026");
  });
});

describe("isTimePassed", () => {
  const now = new Date(2026, 10, 16, 18, 28);
  const plan = (date, time) => ({ date, time });

  it("is true today once the planned time has passed", () => {
    expect(isTimePassed(plan("2026-11-16", "18:25"), now)).toBe(true);
  });

  it("is false before the time, without a time, and on other days", () => {
    expect(isTimePassed(plan("2026-11-16", "18:30"), now)).toBe(false);
    expect(isTimePassed(plan("2026-11-16", "18:28"), now)).toBe(false);
    expect(isTimePassed(plan("2026-11-16", ""), now)).toBe(false);
    expect(isTimePassed(plan("2026-11-17", "08:00"), now)).toBe(false);
    // A visit on an earlier day is missed, not "time passed".
    expect(isTimePassed(plan("2026-11-15", "08:00"), now)).toBe(false);
  });
});

describe("planState", () => {
  it("is upcoming until the day has passed", () => {
    expect(planState(plan("a", "s", TODAY), TODAY)).toBe("upcoming");
    expect(planState(plan("a", "s", "2026-11-09"), TODAY)).toBe("missed");
  });

  it("follows the stored status once the visit is done or removed", () => {
    expect(
      planState(plan("a", "s", "2026-11-01", { status: "COMPLETED" }), TODAY),
    ).toBe("completed");
    expect(
      planState(plan("a", "s", "2026-11-20", { status: "CANCELLED" }), TODAY),
    ).toBe("cancelled");
  });
});

describe("resolvePlans", () => {
  const state = (plans, events) =>
    resolvePlans(plans, inspections(events), TODAY).map((item) => item.state);

  it("keeps a visit upcoming or missed while the school has no new inspection", () => {
    expect(
      state([plan("a", "s1", "2026-11-14"), plan("b", "s2", "2026-11-06")], {}),
    ).toEqual(["upcoming", "missed"]);
  });

  it("completes a visit when the school is inspected, also on another day", () => {
    const [resolved] = resolvePlans(
      [
        plan("a", "s1", "2026-11-20", {
          lastInspectionAt: "2026-09-15T09:00:00.000",
        }),
      ],
      inspections({
        s1: [
          { id: "old", iso: "2026-09-15T09:00:00.000" },
          { id: "new", iso: "2026-11-18T00:00:00.000" },
        ],
      }),
      TODAY,
    );
    expect(resolved).toMatchObject({
      state: "completed",
      eventId: "new",
      visited: "2026-11-18",
    });
  });

  it("does not count the inspection the visit was planned after", () => {
    // Typical: a routine inspection today, and the follow-up planned right away.
    expect(
      state(
        [
          plan("a", "s1", "2027-02-10", {
            lastInspectionAt: "2026-11-10T00:00:00.000",
          }),
        ],
        { s1: [{ id: "today", iso: "2026-11-10T00:00:00.000" }] },
      ),
    ).toEqual(["upcoming"]);
  });

  it("counts a second inspection on the same day as the one already known", () => {
    // Inspected this morning, visit planned, inspected again in the
    // afternoon: both inspections have the same date in DHIS2.
    const [resolved] = resolvePlans(
      [
        plan("a", "s1", TODAY, {
          lastInspectionAt: "2026-11-10T00:00:00.000",
          knownInspectionIds: ["morning"],
        }),
      ],
      inspections({
        s1: [
          { id: "morning", iso: "2026-11-10T00:00:00.000" },
          { id: "afternoon", iso: "2026-11-10T00:00:00.000" },
        ],
      }),
      TODAY,
    );
    expect(resolved).toMatchObject({ state: "completed", eventId: "afternoon" });
  });

  it("does not count the known inspection when the ids are stored", () => {
    expect(
      state(
        [
          plan("a", "s1", "2027-02-10", {
            lastInspectionAt: "2026-11-10T00:00:00.000",
            knownInspectionIds: ["today"],
          }),
        ],
        { s1: [{ id: "today", iso: "2026-11-10T00:00:00.000" }] },
      ),
    ).toEqual(["upcoming"]);
  });

  it("completes the first visit of a never inspected school", () => {
    expect(
      state([plan("a", "s1", "2026-11-06")], {
        s1: [{ id: "first", iso: "2026-11-06T00:00:00.000" }],
      }),
    ).toEqual(["completed"]);
  });

  it("lets one inspection complete one visit: the earliest planned", () => {
    const resolved = resolvePlans(
      [plan("later", "s1", "2027-02-10"), plan("sooner", "s1", "2026-11-14")],
      inspections({ s1: [{ id: "e1", iso: "2026-11-14T00:00:00.000" }] }),
      TODAY,
    );
    expect(resolved.map((item) => [item.id, item.state])).toEqual([
      ["later", "upcoming"],
      ["sooner", "completed"],
    ]);
  });

  it("does not reuse an inspection that already completed a visit", () => {
    expect(
      state(
        [
          plan("done", "s1", "2026-10-01", {
            status: "COMPLETED",
            eventId: "e1",
          }),
          plan("open", "s1", "2026-11-06"),
        ],
        { s1: [{ id: "e1", iso: "2026-10-01T00:00:00.000" }] },
      ),
    ).toEqual(["completed", "missed"]);
  });

  it("leaves a removed visit removed", () => {
    expect(
      state([plan("a", "s1", "2026-11-06", { status: "CANCELLED" })], {
        s1: [{ id: "e1", iso: "2026-11-06T00:00:00.000" }],
      }),
    ).toEqual(["cancelled"]);
  });
});

describe("groupPlans and visitsBySchool", () => {
  const resolved = resolvePlans(
    [
      plan("u2", "s1", "2026-11-20"),
      plan("u1", "s1", "2026-11-12", { time: "09:00" }),
      plan("u0", "s2", "2026-11-12", { time: "08:00" }),
      plan("m2", "s3", "2026-11-08"),
      plan("m1", "s3", "2026-10-30"),
      plan("x", "s4", "2026-11-15", { status: "CANCELLED" }),
    ],
    new Map(),
    TODAY,
  );

  it("sorts upcoming visits soonest first and missed ones oldest first", () => {
    const groups = groupPlans(resolved, TODAY);
    expect(groups.upcoming.map((item) => item.id)).toEqual(["u0", "u1", "u2"]);
    expect(groups.missed.map((item) => item.id)).toEqual(["m1", "m2"]);
    expect(groups.completed).toEqual([]);
  });

  it("finds the next and the missed visit of each school", () => {
    const visits = visitsBySchool(resolved);
    expect(visits.get("s1").next.id).toBe("u1");
    expect(visits.get("s1").missed).toBeNull();
    expect(visits.get("s3").missed.id).toBe("m1");
    expect(visits.has("s4")).toBe(false);
  });
});

describe("storage", () => {
  it("stores type codes and reads them back as the labels the pages use", () => {
    const created = newPlan({
      schoolId: "s1",
      date: "2026-11-14",
      time: "09:00",
      type: "Follow-up",
      note: "Meet the head teacher",
      lastInspectionAt: "2026-09-15T09:00:00.000",
    });
    const document = toDocument([created]);
    expect(document.version).toBe(1);
    expect(document.plans[0]).toMatchObject({
      schoolId: "s1",
      date: "2026-11-14",
      time: "09:00",
      type: "FOLLOW_UP",
      status: "PLANNED",
      lastInspectionAt: "2026-09-15T09:00:00.000",
    });
    expect(fromDocument(JSON.parse(JSON.stringify(document)))).toEqual([
      created,
    ]);
  });

  it("gives every new plan its own id", () => {
    const ids = new Set(
      Array.from(
        { length: 50 },
        () => newPlan({ schoolId: "s", date: TODAY, type: "Routine" }).id,
      ),
    );
    expect(ids.size).toBe(50);
  });

  it("reads an empty or missing document as no plans", () => {
    expect(fromDocument(undefined)).toEqual([]);
    expect(fromDocument({})).toEqual([]);
    expect(fromDocument({ plans: "broken" })).toEqual([]);
  });

  it("leaves out entries that cannot be shown and fills in missing details", () => {
    const plans = fromDocument({
      version: 1,
      plans: [
        null,
        { id: "no-school", date: "2026-11-14" },
        { id: "bad-date", schoolId: "s1", date: "14.11.2026" },
        { id: "ok", schoolId: "s1", date: "2026-11-14", type: "FOLLOW_UP" },
      ],
    });
    expect(plans).toEqual([
      {
        id: "ok",
        schoolId: "s1",
        date: "2026-11-14",
        time: "",
        note: "",
        type: "Follow-up",
        status: "PLANNED",
        lastInspectionAt: null,
        // An entry saved before the ids were stored: compared by date.
        knownInspectionIds: null,
        rescheduleCount: 0,
      },
    ]);
  });
});

describe("explainProblem", () => {
  it("tells a lost connection apart from a refusal", () => {
    expect(explainProblem({ type: "network" })).toMatch(/No connection/);
    expect(explainProblem({ type: "access" })).toMatch(/did not accept/);
  });

  it("passes on what the server said", () => {
    expect(
      explainProblem({
        type: "unknown",
        message: "An unknown error occurred - Internal Server Error (500)",
        details: { message: "Database is busy." },
      }),
    ).toBe(
      "DHIS2 reported a problem: Database is busy. Try again in a moment.",
    );
    expect(
      explainProblem({ type: "unknown", message: "Bad Gateway (502)" }),
    ).toBe(
      "DHIS2 reported a problem: Bad Gateway (502). Try again in a moment.",
    );
  });

  it("keeps the app's own messages as they are", () => {
    expect(
      explainProblem(new Error("This visit is no longer in the plan.")),
    ).toBe("This visit is no longer in the plan.");
    expect(explainProblem(undefined)).toMatch(/Something went wrong/);
  });
});

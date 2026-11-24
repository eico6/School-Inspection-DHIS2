import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  Button,
  ButtonStrip,
  CircularLoader,
  IconFileDocument16,
  IconCalendar16,
  IconChevronLeft16,
  IconChevronRight16,
  IconDelete16,
  IconSearch16,
  InputField,
  NoticeBox,
  SingleSelectField,
  SingleSelectOption,
} from "@dhis2/ui";
import {
  Page,
  Heading,
  Panel,
  PreviewTable,
} from "../components/InspectionLayout";
import { DraftInProgress } from "../components/DraftInProgress";
import { OfflineSave } from "../components/OfflineSave";
import { OutboxPanel, LastSent } from "../components/OutboxPanel";
import {
  MoreActions,
  PriorityBadge,
  RowActions,
  SchoolLocation,
  TimePassedTag,
} from "../components/SchoolVisit";
import { VisitDialog } from "../components/VisitDialogs";
import { useMediaQuery } from "../hooks/useMediaQuery";
import { usePlanner } from "../hooks/usePlanner";
import { usePreview } from "../preview/PreviewContext";
import {
  daysFromToday,
  displayDate,
  explainProblem,
  isTimePassed,
} from "../utils/plans";
import { sortSchools, visitKey } from "../utils/visitPlanning";
import { RelativeTime } from "../components/RelativeTime";
import classes from "../App.module.css";

const PAGE_SIZE = 10;
// Up to this width (a tablet) the bar's Start inspection moves into the menu.
const TABLET = "(max-width: 1024px)";
const BY_PRIORITY = { key: "priority", direction: "asc" };
const BY_DATE = { key: "next", direction: "asc" };

const SHOW = [
  { id: "all", label: "All schools", test: () => true },
  { id: "planned", label: "Planned visits", test: (s) => Boolean(s.nextVisit) },
  { id: "missed", label: "Missed visits", test: (s) => Boolean(s.missedVisit) },
];

const lastUsed = {
  search: "",
  area: "all",
  show: "all",
  sort: BY_PRIORITY,
  page: 1,
};

function useLastUsed(name) {
  const [value, setValue] = useState(lastUsed[name]);
  const change = (next) => {
    lastUsed[name] = next;
    setValue(next);
  };
  return [value, change];
}

function NextVisit({ school, today }) {
  const visit = school.nextVisit ?? school.missedVisit;
  if (!visit) return <span className={classes.muted}>Not planned</span>;
  const missed = Boolean(school.missedVisit);
  return (
    <div className={classes.cellStack}>
      <span>
        <RelativeTime value={visit.date} dateOnly time={visit.time} />
        {visit.date !== today && visit.time && " at " + visit.time}
      </span>
      {visit.type && <span>{visit.type}</span>}
      {!missed && <TimePassedTag plan={visit} />}
      {visit.note && <span className={classes.muted}>{visit.note}</span>}
    </div>
  );
}

// The next planned visit (a missed one first), whatever the filters say, as a
// card: the date, what it is, the school and the type, and the actions.
function NextVisits({ schools, today, onStart, itemsFor }) {
  const tablet = useMediaQuery(TABLET);
  const school = schools
    .filter((item) => item.nextVisit || item.missedVisit)
    .sort(
      (a, b) =>
        visitKey(a).localeCompare(visitKey(b)) || a.name.localeCompare(b.name),
    )[0];
  if (!school) {
    return (
      <div className={classes.visitCard}>
        <span className={classes.muted}>
          No visits are planned. Use Plan visit to add one.
        </span>
      </div>
    );
  }
  const missed = Boolean(school.missedVisit);
  const visit = school.nextVisit ?? school.missedVisit;
  const days = daysFromToday(visit.date, today);
  const passed = !missed && isTimePassed(visit);
  const tone = missed || passed ? "missed" : days === 0 ? "today" : "later";
  const month = new Date(visit.date + "T12:00:00")
    .toLocaleString("en-GB", { month: "short" })
    .toUpperCase();

  let label = "Next visit";
  let detail = (
    <>
      <RelativeTime value={visit.date} dateOnly time={visit.time} />
      {days !== 0 && visit.time && " at " + visit.time}
    </>
  );
  if (missed) {
    label = "Missed visit";
    detail = (days === -1 ? "1 day" : -days + " days") + " overdue";
  } else if (passed) {
    label = "Time passed";
  }

  return (
    <div className={classes.visitCard} data-tone={tone}>
      <div className={classes.visitDate} aria-hidden="true">
        <span>{month}</span>
        <strong>{Number(visit.date.slice(8))}</strong>
      </div>
      <div className={classes.visitText}>
        <span className={classes.visitLabel}>
          <span className={classes.visitTone}>{label}</span>
          {detail && <> · {detail}</>}
        </span>
        <Link className={classes.visitSchool} to={"/schools/" + school.id}>
          {school.name}
        </Link>
        <span className={classes.muted}>
          {visit.type + " inspection"}
          {visit.note && " · " + visit.note}
        </span>
      </div>
      <RowActions className={classes.nextVisitActions}>
        {!tablet && (
          <Button
            primary
            icon={<IconFileDocument16 />}
            onClick={() => onStart(school)}
          >
            Start inspection
          </Button>
        )}
        <MoreActions
          primary={false}
          text="More"
          label={"More actions for " + school.name}
          items={[
            ...(tablet
              ? [
                  {
                    label: "Start inspection",
                    icon: <IconFileDocument16 />,
                    onClick: () => onStart(school),
                  },
                ]
              : []),
            ...itemsFor(visit),
          ]}
        />
      </RowActions>
    </div>
  );
}

export function DashboardPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [added] = useState(location.state);
  useEffect(() => {
    if (location.state) navigate(location.pathname, { replace: true });
  }, [location, navigate]);
  const planner = usePlanner();
  const { schools, areas, today, loading, error, savedAt, refetch } = planner;
  const preview = usePreview();
  const [search, setSearch] = useLastUsed("search");
  const [area, setArea] = useLastUsed("area");
  const [show, setShow] = useLastUsed("show");
  const [sort, setSort] = useLastUsed("sort");
  const [page, setPage] = useLastUsed("page");
  const [dialog, setDialog] = useState(null);

  const restart = (change) => (value) => {
    change(value);
    setPage(1);
  };

  const inArea = schools.filter(
    (school) => area === "all" || school.areaId === area,
  );
  const shown = SHOW.find((option) => option.id === show) ?? SHOW[0];
  // "All schools" is sorted by priority. "Planned visits" and "Missed visits"
  // are sorted by the date of the visit, unless the inspector picked a column.
  const byPriority = sort.key === BY_PRIORITY.key && sort.direction === "asc";
  const activeSort =
    byPriority && shown.id !== "all" ? BY_DATE : sort;
  const query = search.trim().toLowerCase();
  const matches = sortSchools(
    inArea.filter(
      (school) =>
        shown.test(school) &&
        (school.name.toLowerCase().includes(query) ||
          school.code.toLowerCase().includes(query)),
    ),
    activeSort,
  );

  const pageCount = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const first = (currentPage - 1) * PAGE_SIZE;
  const visible = matches.slice(first, first + PAGE_SIZE);
  const dialogSchool =
    dialog && schools.find((school) => school.id === dialog.plan.schoolId);

  const sortable = (key) => ({
    sortDirection:
      activeSort.key === key ? activeSort.direction : "default",
    onSort: (direction) =>
      restart(setSort)(
        direction === "default" ? BY_PRIORITY : { key, direction },
      ),
  });

  const columns = [
    { key: "school", label: "School", ...sortable("school") },
    {
      key: "priority",
      label: "Priority",
      width: "100px",
      ...sortable("priority"),
    },
    {
      key: "last",
      label: "Last inspection",
      width: "150px",
      ...sortable("last"),
    },
    { key: "next", label: "Next visit", width: "190px", ...sortable("next") },
    { key: "action", label: "Action", width: "90px", align: "right" },
  ];

  function startInspection(school) {
    const visit = school.nextVisit ?? school.missedVisit;
    if (visit) preview.updateDraft(school, { type: visit.type });
    navigate("/schools/" + school.id + "/inspect");
  }

  // Reschedule and remove, for a school that has a planned or missed visit.
  const visitItems = (plan) =>
    plan && !planner.plansError
      ? [
          {
            label: "Reschedule",
            icon: <IconCalendar16 />,
            onClick: () => setDialog({ kind: "reschedule", plan }),
          },
          {
            label: "Remove visit",
            icon: <IconDelete16 />,
            destructive: true,
            onClick: () => setDialog({ kind: "remove", plan }),
          },
        ]
      : [];

  // All actions of a school are in one "more" menu on its row.
  const actionsFor = (school) => {
    const plan = school.nextVisit ?? school.missedVisit;
    const items = [];
    items.push({
      label: "Start inspection",
      icon: <IconFileDocument16 />,
      onClick: () => startInspection(school),
    });
    if (!plan && !school.closed) {
      items.push({
        label: "Plan visit",
        icon: <IconCalendar16 />,
        onClick: () =>
          navigate("/plan/new?school=" + school.id, {
            state: { returnTo: "/" },
          }),
      });
    }
    items.push(...visitItems(plan));
    return (
      <RowActions>
        <MoreActions
          primary={false}
          label={"Actions for " + school.name}
          items={items}
        />
      </RowActions>
    );
  };

  let subtitle = "Loading schools…";
  if (!loading && !error) {
    subtitle =
      areas.map((item) => item.displayName).join(", ") +
      " · " +
      schools.length +
      " schools";
  } else if (error) {
    subtitle = "Schools could not be loaded";
  }

  return (
    <Page>
      <Heading title="Dashboard" subtitle={subtitle}>
        <ButtonStrip>
          <Button
            icon={<IconCalendar16 />}
            onClick={() => navigate("/plan/new", { state: { returnTo: "/" } })}
          >
            Plan visit
          </Button>
          <Button
            primary
            icon={<IconFileDocument16 />}
            onClick={() => navigate("/inspect")}
          >
            New inspection
          </Button>
        </ButtonStrip>
      </Heading>
      {added?.added && (
        <NoticeBox valid title="Visit planned">
          {added.added} on {displayDate(added.date)} is saved in your inspection
          plan.
        </NoticeBox>
      )}
      {savedAt && (
        <p className={classes.muted}>
          These schools are the copy saved on this device{" "}
          <RelativeTime value={savedAt} />
          .
        </p>
      )}
      <OutboxPanel />
      <LastSent />
      <OfflineSave />
      {loading && <CircularLoader />}
      {error && (
        <NoticeBox error title="Could not load your schools">
          {error.message}
          <div>
            <Button small onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        </NoticeBox>
      )}
      {!loading && !error && (
        <>
          {planner.plansError && (
            <NoticeBox warning title="Could not load your inspection plan">
              {explainProblem(planner.plansError)} Planned and missed visits are
              not shown until it loads.
              <div>
                <Button small onClick={() => planner.reloadPlans()}>
                  Try again
                </Button>
              </div>
            </NoticeBox>
          )}
          {!planner.plansError && (
            <NextVisits
              schools={schools}
              today={today}
              onStart={startInspection}
              itemsFor={visitItems}
            />
          )}
          <DraftInProgress />
          <Panel>
            <div className={classes.filters}>
              <InputField
                label="Search schools"
                name="search-schools"
                value={search}
                onChange={({ value }) => restart(setSearch)(value)}
                placeholder="School name or code"
                prefixIcon={<IconSearch16 />}
              />
              <SingleSelectField
                label="Show"
                selected={shown.id}
                onChange={({ selected }) => restart(setShow)(selected)}
              >
                {SHOW.map((option) => (
                  <SingleSelectOption
                    key={option.id}
                    value={option.id}
                    label={
                      option.label +
                      " (" +
                      inArea.filter(option.test).length +
                      ")"
                    }
                  />
                ))}
              </SingleSelectField>
              {areas.length > 1 && (
                <SingleSelectField
                  label="Area"
                  selected={area}
                  onChange={({ selected }) => restart(setArea)(selected)}
                >
                  <SingleSelectOption
                    value="all"
                    label={"All areas (" + schools.length + ")"}
                  />
                  {areas.map((item) => (
                    <SingleSelectOption
                      key={item.id}
                      value={item.id}
                      label={
                        item.displayName +
                        " (" +
                        schools.filter((school) => school.areaId === item.id)
                          .length +
                        ")"
                      }
                    />
                  ))}
                </SingleSelectField>
              )}
            </div>
          </Panel>
          {matches.length ? (
            <>
              <PreviewTable
                label="Assigned schools"
                tableClassName={classes.assignedSchoolsTable}
                columns={columns}
                rows={visible.map((school) => ({
                  id: school.id,
                  school: (
                    <div className={classes.cellStack}>
                      <Link to={"/schools/" + school.id}>{school.name}</Link>
                      <SchoolLocation school={school} />
                    </div>
                  ),
                  priority: (
                    <PriorityBadge
                      level={school.priority}
                      reasons={school.priorityReasons}
                    />
                  ),
                  last: school.date ? (
                    <div className={classes.cellStack}>
                      <RelativeTime value={school.lastIso} dateOnly />
                      {school.type && (
                        <span className={classes.muted}>{school.type}</span>
                      )}
                    </div>
                  ) : (
                    <span className={classes.muted}>Never</span>
                  ),
                  next: <NextVisit school={school} today={today} />,
                  action: actionsFor(school),
                }))}
              />
              <div className={classes.actions}>
                <span className={classes.muted}>
                  Showing {first + 1}–{first + visible.length} of{" "}
                  {matches.length} schools
                </span>
                <div className={classes.inline}>
                  <Button
                    small
                    disabled={currentPage === 1}
                    icon={<IconChevronLeft16 />}
                    onClick={() => setPage(currentPage - 1)}
                  >
                    Previous page
                  </Button>
                  <span>
                    Page {currentPage} of {pageCount}
                  </span>
                  <Button
                    small
                    disabled={currentPage === pageCount}
                    icon={<IconChevronRight16 />}
                    onClick={() => setPage(currentPage + 1)}
                  >
                    Next page
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <NoticeBox title="No matching schools">
              Try another school name or code, or choose All schools.
            </NoticeBox>
          )}
        </>
      )}
      <VisitDialog
        dialog={dialog}
        school={dialogSchool}
        today={today}
        onClose={() => setDialog(null)}
      />
    </Page>
  );
}

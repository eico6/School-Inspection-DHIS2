import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  Button,
  ButtonStrip,
  Chip,
  CircularLoader,
  IconAdd16,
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
  TypeTag,
} from "../components/InspectionLayout";
import { OutboxPanel, LastSent } from "../components/OutboxPanel";
import {
  MoreActions,
  PriorityBadge,
  RowActions,
  TimePassedTag,
} from "../components/SchoolVisit";
import { VisitDialog } from "../components/VisitDialogs";
import { usePlanner } from "../hooks/usePlanner";
import { usePreview } from "../preview/PreviewContext";
import {
  describeWhen,
  displayDate,
  displayWhen,
  explainProblem,
} from "../utils/plans";
import { REASONS, countReasons, sortSchools } from "../utils/visitPlanning";
import classes from "../App.module.css";

const PAGE_SIZE = 10;
const BY_PRIORITY = { key: "priority", direction: "asc" };

const SHOW = REASONS.filter(
  (reason) => reason.id !== "upToDate" && reason.id !== "closed",
);

const lastUsed = {
  search: "",
  area: "all",
  show: [],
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
      {displayWhen(visit)}
      <span className={missed ? classes.missed : classes.muted}>
        {missed
          ? "Missed " + describeWhen(visit.date, today)
          : describeWhen(visit.date, today)}
      </span>
      {!missed && <TimePassedTag plan={visit} />}
      {visit.note && <span className={classes.muted}>{visit.note}</span>}
    </div>
  );
}

function VisitType({ school }) {
  const type = school.nextVisit?.type ?? school.suggested;
  return <TypeTag type={type} />;
}

export function PlannerPage() {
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
  const counts = countReasons(inArea);
  const toggle = (id) =>
    restart(setShow)(
      show.includes(id) ? show.filter((item) => item !== id) : [...show, id],
    );
  const query = search.trim().toLowerCase();
  const matches = sortSchools(
    inArea.filter(
      (school) =>
        (show.length === 0 || show.includes(school.need.reason)) &&
        (school.name.toLowerCase().includes(query) ||
          school.code.toLowerCase().includes(query)),
    ),
    sort,
  );

  const pageCount = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const first = (currentPage - 1) * PAGE_SIZE;
  const visible = matches.slice(first, first + PAGE_SIZE);
  const dialogSchool =
    dialog && schools.find((school) => school.id === dialog.plan.schoolId);

  const sortable = (key) => ({
    sortDirection: sort.key === key ? sort.direction : "default",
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
    { key: "type", label: "Type", width: "110px" },
    { key: "action", label: "Action", width: "90px", align: "right" },
  ];

  function startInspection(school) {
    const visit = school.nextVisit ?? school.missedVisit;
    if (visit) preview.updateDraft(school, { type: visit.type });
    navigate("/schools/" + school.id + "/inspect");
  }

  // All actions of a school are in one "more" menu on its row.
  const actionsFor = (school) => {
    const plan = school.nextVisit ?? school.missedVisit;
    const items = [];
    items.push({
      label: "Start inspection",
      icon: <IconAdd16 />,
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
    if (plan && !planner.plansError) {
      items.push(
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
      );
    }
    return (
      <RowActions>
        <MoreActions label={"Actions for " + school.name} items={items} />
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
            icon={<IconAdd16 />}
            onClick={() => navigate("/plan/new", { state: { returnTo: "/" } })}
          >
            Plan visit
          </Button>
          <Button
            primary
            icon={<IconAdd16 />}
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
        <NoticeBox warning title="No connection to DHIS2">
          These schools are the copy saved on this device on{" "}
          {new Date(savedAt).toLocaleString("en-GB", {
            day: "2-digit",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
          })}
          . New inspections are saved here and sent when you are back online.
        </NoticeBox>
      )}
      <OutboxPanel />
      <LastSent />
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
            <div
              className={classes.chips}
              role="group"
              aria-label="Show schools"
            >
              <Chip
                selected={show.length === 0}
                onClick={() => restart(setShow)([])}
              >
                {"All schools (" + counts.all + ")"}
              </Chip>
              {SHOW.map((reason) => (
                <Chip
                  key={reason.id}
                  selected={show.includes(reason.id)}
                  onClick={() => toggle(reason.id)}
                >
                  {reason.label + " (" + counts[reason.id] + ")"}
                </Chip>
              ))}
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
                      {school.date}
                      {school.type && (
                        <span className={classes.muted}>{school.type}</span>
                      )}
                    </div>
                  ) : (
                    <span className={classes.muted}>Never</span>
                  ),
                  next: <NextVisit school={school} today={today} />,
                  type: <VisitType school={school} />,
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

import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  Button,
  ButtonStrip,
  CircularLoader,
  IconAdd16,
  IconChevronLeft16,
  IconChevronRight16,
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
import { TimePassedTag, VisitReason } from "../components/SchoolVisit";
import { VisitDialog } from "../components/VisitDialogs";
import { usePlanner } from "../hooks/usePlanner";
import { usePreview } from "../preview/PreviewContext";
import {
  describeWhen,
  displayDate,
  displayWhen,
  explainProblem,
} from "../utils/plans";
import { countReasons, sortSchools } from "../utils/priority";
import searchIcon from "../assets/inspection/search.svg";
import classes from "../App.module.css";

const PAGE_SIZE = 10;
const BY_PRIORITY = { key: "priority", direction: "asc" };

// The search, sort and page the inspector last chose, kept while the app is
// open, so that coming back from a school does not reset the list.
const lastUsed = {
  search: "",
  area: "all",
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

// The type of inspection to carry out: the planned one, or the suggested one
// when no visit is planned.
function VisitType({ school }) {
  const type = school.nextVisit?.type ?? school.suggested;
  return (
    <div className={classes.cellStack}>
      <span>
        <TypeTag type={type} />
      </span>
      <span className={classes.muted}>
        {school.nextVisit ? "Planned" : "Suggested"}
      </span>
    </div>
  );
}

function PlannedVisit({ school, planner }) {
  if (planner.plansLoading || planner.plansError) {
    return <span className={classes.muted}>—</span>;
  }
  const visit = school.nextVisit ?? school.missedVisit;
  if (!visit) return <span className={classes.muted}>Not planned</span>;
  return (
    <div className={classes.cellStack}>
      {displayWhen(visit)}
      <span className={classes.muted}>
        {school.nextVisit
          ? describeWhen(visit.date, planner.today)
          : "Missed " + describeWhen(visit.date, planner.today)}
      </span>
      {school.nextVisit && <TimePassedTag plan={visit} />}
    </div>
  );
}

export function PlannerPage() {
  const navigate = useNavigate();
  const location = useLocation();
  // Set by the Plan visit form when it was opened from this page. Kept for this
  // visit to the page only, so "Visit planned" does not come back on reload.
  const [added] = useState(location.state);
  useEffect(() => {
    if (location.state) navigate(location.pathname, { replace: true });
  }, [location, navigate]);
  const planner = usePlanner();
  const { schools, areas, today, loading, error, savedAt, refetch } = planner;
  const preview = usePreview();
  const [search, setSearch] = useLastUsed("search");
  const [area, setArea] = useLastUsed("area");
  const [sort, setSort] = useLastUsed("sort");
  const [page, setPage] = useLastUsed("page");
  const [dialog, setDialog] = useState(null); // { kind, plan }

  // Any change to the search or the order starts again at the first page.
  const restart = (change) => (value) => {
    change(value);
    setPage(1);
  };

  const inArea = schools.filter(
    (school) => area === "all" || school.areaId === area,
  );
  const counts = countReasons(inArea);
  const query = search.trim().toLowerCase();
  const matches = sortSchools(
    inArea.filter(
      (school) =>
        school.name.toLowerCase().includes(query) ||
        school.code.toLowerCase().includes(query),
    ),
    sort,
  );

  const pageCount = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const first = (currentPage - 1) * PAGE_SIZE;
  const visible = matches.slice(first, first + PAGE_SIZE);
  const dialogSchool =
    dialog && schools.find((school) => school.id === dialog.plan.schoolId);

  // Sorting by a column; back to visit priority when the column is reset.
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
      width: "220px",
      ...sortable("priority"),
    },
    {
      key: "last",
      label: "Last inspection",
      width: "160px",
      ...sortable("last"),
    },
    { key: "type", label: "Type", width: "110px" },
    { key: "visit", label: "Planned visit", width: "150px" },
    { key: "action", label: "Action", width: "300px", align: "right" },
  ];

  function startInspection(school) {
    // A planned visit starts with the type that was planned.
    if (school.nextVisit) {
      preview.updateDraft(school, { type: school.nextVisit.type });
    }
    navigate("/schools/" + school.id + "/inspect");
  }

  // The same actions as in the inspection plan for a planned or missed visit.
  const actionsFor = (school) => {
    const plan = school.nextVisit ?? school.missedVisit;
    return (
      <ButtonStrip end>
        {!school.missedVisit && (
          <Button
            small
            primary={Boolean(school.nextVisit)}
            onClick={() => startInspection(school)}
          >
            Start inspection
          </Button>
        )}
        {plan && !planner.plansError && (
          <>
            <Button
              small
              onClick={() => setDialog({ kind: "reschedule", plan })}
            >
              Reschedule
            </Button>
            <Button small onClick={() => setDialog({ kind: "remove", plan })}>
              Remove
            </Button>
          </>
        )}
      </ButtonStrip>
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
      <Heading title="Assigned schools" subtitle={subtitle}>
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
            <div className={areas.length > 1 ? classes.filters : undefined}>
              <InputField
                label="Search schools"
                name="search-schools"
                value={search}
                onChange={({ value }) => restart(setSearch)(value)}
                placeholder="School name or code"
                prefixIcon={<img src={searchIcon} alt="" />}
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
          </Panel>
          {matches.length ? (
            <>
              {sort.key === "priority" && sort.direction === "asc" && (
                <p className={classes.muted}>
                  Sorted by visit priority: missed visits first, then planned
                  visits, follow-ups due, schools never inspected and routine
                  inspections due.
                  {counts.closed > 0 &&
                    ` Closed schools (${counts.closed}) are listed last.`}
                </p>
              )}
              <PreviewTable
                label="Assigned schools"
                columns={columns}
                rows={visible.map((school) => ({
                  id: school.id,
                  school: (
                    <div className={classes.cellStack}>
                      <Link to={"/schools/" + school.id}>{school.name}</Link>
                      <span className={classes.muted}>{school.location}</span>
                    </div>
                  ),
                  priority: <VisitReason need={school.need} />,
                  last: school.date ? (
                    <div className={classes.cellStack}>
                      {school.date}
                      <span className={classes.muted}>
                        {[school.ago, school.type].filter(Boolean).join(" · ")}
                      </span>
                    </div>
                  ) : (
                    <span className={classes.muted}>Never</span>
                  ),
                  type: <VisitType school={school} />,
                  visit: <PlannedVisit school={school} planner={planner} />,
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
              Try another school name or code.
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

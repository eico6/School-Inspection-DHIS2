import React, { useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Button,
  ButtonStrip,
  Checkbox,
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
} from "../components/InspectionLayout";
import { OutboxPanel, LastSent } from "../components/OutboxPanel";
import { VisitReason } from "../components/SchoolVisit";
import { usePlanner } from "../hooks/usePlanner";
import { describeWhen, displayWhen, explainProblem } from "../utils/plans";
import { REASONS, countReasons } from "../utils/priority";
import searchIcon from "../assets/inspection/search.svg";
import classes from "../App.module.css";
import styles from "./PlannerPage.module.css";

const PAGE_SIZE = 10;

// The filters the inspector last chose, kept while the app is open, so that
// coming back from a school does not reset the list to its first page.
const lastUsed = {
  search: "",
  reason: "all",
  area: "all",
  readyOnly: false,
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

// One count per reason to visit; choosing one filters the list. "Missed visit"
// is only shown when there is one. Closed schools need no visit, so they get
// no box: they are at the end of the list under All schools.
function ReasonFilter({ counts, selected, onSelect }) {
  const choices = [
    { id: "all", label: "All schools", help: "In your assigned areas" },
    ...REASONS.filter(
      (reason) =>
        reason.id !== "closed" &&
        (reason.id !== "missed" || counts.missed > 0 || selected === "missed"),
    ),
  ];
  return (
    <div
      className={styles.reasons}
      role="group"
      aria-label="Show schools by reason to visit"
    >
      {choices.map((choice) => (
        <button
          key={choice.id}
          type="button"
          className={
            styles.reason +
            (selected === choice.id ? " " + styles.selectedReason : "")
          }
          aria-pressed={selected === choice.id}
          onClick={() => onSelect(choice.id)}
        >
          <span className={styles.reasonCount}>{counts[choice.id]}</span>
          <span className={styles.reasonLabel}>{choice.label}</span>
          <span className={classes.muted}>{choice.help}</span>
        </button>
      ))}
    </div>
  );
}

function PlannedVisit({ school, planner }) {
  const visit = school.nextVisit;
  if (planner.plansLoading || planner.plansError) {
    return <span className={classes.muted}>—</span>;
  }
  if (!visit) return <span className={classes.muted}>Not planned</span>;
  return (
    <div className={classes.cellStack}>
      {displayWhen(visit)}
      <span className={classes.muted}>
        {visit.type} · {describeWhen(visit.date, planner.today)}
      </span>
    </div>
  );
}

export function PlannerPage() {
  const navigate = useNavigate();
  const planner = usePlanner();
  const { schools, areas, loading, error, savedAt, refetch } = planner;
  const [search, setSearch] = useLastUsed("search");
  const [reason, setReason] = useLastUsed("reason");
  const [area, setArea] = useLastUsed("area");
  const [readyOnly, setReadyOnly] = useLastUsed("readyOnly");
  const [page, setPage] = useLastUsed("page");

  // Any change to a filter starts again at the first page.
  const filter = (change) => (value) => {
    change(value);
    setPage(1);
  };

  const ready = schools.filter((school) => school.canInspect).length;
  const inArea = schools.filter(
    (school) =>
      (area === "all" || school.areaId === area) &&
      (!readyOnly || school.canInspect),
  );
  const counts = countReasons(inArea);
  const query = search.trim().toLowerCase();
  // `schools` is already in order of visit priority (see utils/priority.js).
  const matches = inArea.filter(
    (school) =>
      (reason === "all" || school.need.reason === reason) &&
      (school.name.toLowerCase().includes(query) ||
        school.code.toLowerCase().includes(query)),
  );

  const pageCount = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const first = (currentPage - 1) * PAGE_SIZE;
  const visible = matches.slice(first, first + PAGE_SIZE);
  const upcoming = planner.plans.filter((plan) => plan.state === "upcoming");

  const columns = [
    { key: "school", label: "School" },
    { key: "last", label: "Last inspection", width: "160px" },
    { key: "need", label: "Why visit", width: "250px" },
    { key: "visit", label: "Planned visit", width: "160px" },
    { key: "action", label: "Action", width: "250px", align: "right" },
  ];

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
          <Button onClick={() => navigate("/plan")}>
            Inspection plan
            {!loading && !error && !planner.plansError
              ? " (" + upcoming.length + ")"
              : ""}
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
          <ReasonFilter
            counts={counts}
            selected={reason}
            onSelect={filter(setReason)}
          />
          <Panel>
            <div className={areas.length > 1 ? classes.filters : undefined}>
              <InputField
                label="Search schools"
                name="search-schools"
                value={search}
                onChange={({ value }) => filter(setSearch)(value)}
                placeholder="School name or code"
                prefixIcon={<img src={searchIcon} alt="" />}
              />
              {areas.length > 1 && (
                <SingleSelectField
                  label="Area"
                  selected={area}
                  onChange={({ selected }) => filter(setArea)(selected)}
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
            {ready < schools.length && (
              <div>
                <Checkbox
                  name="ready-only"
                  label={
                    "Show only schools where inspections can be saved (" +
                    ready +
                    " of " +
                    schools.length +
                    ")"
                  }
                  checked={readyOnly}
                  onChange={({ checked }) => filter(setReadyOnly)(checked)}
                />
                <p className={classes.muted + " " + styles.checkboxHelp}>
                  The other schools have not been added to the School Inspection
                  program in DHIS2 yet. You can still plan visits to them.
                </p>
              </div>
            )}
          </Panel>
          {matches.length ? (
            <>
              <p className={classes.muted}>
                {reason === "all"
                  ? "Sorted by visit priority: missed visits first, then follow-ups due, schools never inspected and routine inspections due." +
                    (counts.closed > 0
                      ? ` Closed schools (${counts.closed}) are listed last.`
                      : "")
                  : REASONS.find((item) => item.id === reason)?.sorted}
              </p>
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
                  need: <VisitReason need={school.need} />,
                  visit: <PlannedVisit school={school} planner={planner} />,
                  action: (
                    <ButtonStrip end>
                      <Button
                        small
                        onClick={() =>
                          navigate("/plan/new?school=" + school.id)
                        }
                      >
                        Plan visit
                      </Button>
                      <Button
                        small
                        onClick={() =>
                          navigate("/schools/" + school.id + "/inspect")
                        }
                      >
                        Start inspection
                      </Button>
                    </ButtonStrip>
                  ),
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
              Try another school name, area or reason to visit.
            </NoticeBox>
          )}
        </>
      )}
    </Page>
  );
}

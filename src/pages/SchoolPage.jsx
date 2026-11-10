import React, { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import {
  Button,
  ButtonStrip,
  CircularLoader,
  IconAdd16,
  InputField,
  NoticeBox,
  SingleSelectField,
  SingleSelectOption,
} from "@dhis2/ui";
import {
  Page,
  Heading,
  BackLink,
  Panel,
  PreviewTable,
  TypeTag,
  MissingSchool,
} from "../components/InspectionLayout";
import {
  InspectionDetails,
  InspectionSummary,
} from "../components/InspectionDetails";
import {
  ReasonTag,
  SchoolLocation,
  SchoolWarnings,
} from "../components/SchoolVisit";
import { usePlanner } from "../hooks/usePlanner";
import { useSchoolHistory } from "../hooks/useSchoolHistory";
import { summariseRecommendations } from "../utils/inspection";
import { describeWhen, displayWhen } from "../utils/plans";
import searchIcon from "../assets/inspection/search.svg";
import classes from "../App.module.css";

function RecommendationsCell({ recommendations }) {
  const { total, parts } = summariseRecommendations(recommendations);
  if (!total) return <span className={classes.muted}>None</span>;
  return (
    <div className={classes.cellStack}>
      {total} new
      <span className={classes.muted}>{parts.join(" · ")}</span>
    </div>
  );
}

export function SchoolPage() {
  const { schoolId } = useParams();
  const planner = usePlanner();
  const school = planner.schools.find((item) => item.id === schoolId);
  if (!school) return <MissingSchool />;
  // The key starts a fresh log (and history request) for another school.
  return <SchoolLog key={school.id} school={school} planner={planner} />;
}

function PlannedVisit({ school, planner }) {
  const { nextVisit } = school;
  if (planner.plansLoading) {
    return <span className={classes.muted}>Loading…</span>;
  }
  if (planner.plansError) {
    return (
      <>
        <span className={classes.muted}>
          Your inspection plan could not be loaded
        </span>
        <Button small onClick={() => planner.reloadPlans()}>
          Try again
        </Button>
      </>
    );
  }
  if (!nextVisit) {
    return <span className={classes.muted}>No visit planned</span>;
  }
  return (
    <>
      {displayWhen(nextVisit)} ({describeWhen(nextVisit.date, planner.today)})
      <TypeTag type={nextVisit.type} />
      <Link to="/plan">Open inspection plan</Link>
    </>
  );
}

// Why and when to visit this school, and where it is.
function VisitStatus({ school, planner }) {
  const { need } = school;
  return (
    <Panel title="Visit">
      <dl className={classes.summaryList}>
        <div>
          <dt>Why visit</dt>
          <dd className={classes.inline}>
            <ReasonTag reason={need.reason} />
            {[need.detail, need.note].filter(Boolean).join(". ")}
          </dd>
        </div>
        <div>
          <dt>Planned visit</dt>
          <dd className={classes.inline}>
            <PlannedVisit school={school} planner={planner} />
          </dd>
        </div>
        <div>
          <dt>Location</dt>
          <dd>
            <SchoolLocation school={school} showCoordinates />
          </dd>
        </div>
      </dl>
    </Panel>
  );
}

// The school log: what is known about one school. The latest inspection in
// full, then every inspection, newest first. Separate component so the
// history is only requested once the school is known.
function SchoolLog({ school, planner }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("any");
  const { entries, loading, error, refetch } = useSchoolHistory(school.id);

  const base = "/schools/" + school.id;
  const query = search.trim().toLowerCase();
  const matches = entries.filter(
    (entry) =>
      entry.searchText.includes(query) &&
      (typeFilter === "any" ||
        (typeFilter === "unknown" ? !entry.type : entry.type === typeFilter)),
  );
  const reportPath = (entry) => base + "/report?event=" + entry.id;
  const latest = entries[0];

  const parts = [school.location];
  if (!loading && !error) {
    parts.push(
      entries.length === 1 ? "1 inspection" : entries.length + " inspections",
    );
    parts.push(
      entries.length ? "Last inspected " + entries[0].date : "Never inspected",
    );
  }

  return (
    <Page>
      <BackLink />
      <Heading title={school.name} subtitle={parts.filter(Boolean).join(" · ")}>
        <ButtonStrip>
          <Button onClick={() => navigate("/plan/new?school=" + school.id)}>
            Plan visit
          </Button>
          <Button
            primary
            icon={<IconAdd16 />}
            onClick={() => navigate(base + "/inspect")}
          >
            Start inspection
          </Button>
        </ButtonStrip>
      </Heading>
      <SchoolWarnings school={school} />
      <VisitStatus school={school} planner={planner} />
      {loading && <CircularLoader />}
      {error && (
        <NoticeBox error title="Could not load previous inspections">
          {error.message}
          <div>
            <Button small onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        </NoticeBox>
      )}
      {!loading && !error && !entries.length && (
        <NoticeBox title="No previous inspections">
          This school has not been inspected yet. Start a routine inspection to
          record its first visit.
        </NoticeBox>
      )}
      {!loading && !error && latest && (
        <>
          <Panel title="Latest inspection">
            <InspectionSummary entry={latest}>
              <Button small onClick={() => navigate(reportPath(latest))}>
                Open as report
              </Button>
            </InspectionSummary>
            <InspectionDetails entry={latest} form={planner.form} />
          </Panel>
          <h2>All inspections</h2>
          <Panel>
            <div className={classes.filters}>
              <InputField
                label="Search reports"
                name="search-reports"
                value={search}
                onChange={({ value }) => setSearch(value)}
                placeholder="Comment or recommendation contains…"
                prefixIcon={<img src={searchIcon} alt="" />}
              />
              <SingleSelectField
                label="Inspection type"
                selected={typeFilter}
                onChange={({ selected }) => setTypeFilter(selected)}
              >
                <SingleSelectOption value="any" label="All types" />
                <SingleSelectOption value="Routine" label="Routine" />
                <SingleSelectOption value="Follow-up" label="Follow-up" />
                <SingleSelectOption value="unknown" label="Type not recorded" />
              </SingleSelectField>
            </div>
          </Panel>
          {matches.length ? (
            <PreviewTable
              label="Inspection history"
              columns={[
                { key: "date", label: "Date" },
                { key: "inspector", label: "Inspector", width: "190px" },
                { key: "type", label: "Type", width: "150px" },
                {
                  key: "recommendations",
                  label: "Recommendations",
                  width: "170px",
                },
                {
                  key: "action",
                  label: "Action",
                  width: "180px",
                  align: "right",
                },
              ]}
              rows={matches.map((entry) => ({
                id: entry.id,
                date: (
                  <div className={classes.cellStack}>
                    <Link to={reportPath(entry)}>{entry.date}</Link>
                    <span className={classes.muted}>
                      {entry.ago}
                      {!entry.completed && " · Not completed"}
                    </span>
                  </div>
                ),
                inspector: entry.inspector ?? "—",
                type: entry.type ?? "—",
                recommendations: (
                  <RecommendationsCell
                    recommendations={entry.recommendations}
                  />
                ),
                action: (
                  <Button small onClick={() => navigate(reportPath(entry))}>
                    View report
                  </Button>
                ),
              }))}
            />
          ) : (
            <NoticeBox title="No matching reports">
              Try another search or inspection type.
            </NoticeBox>
          )}
          <p className={classes.muted}>
            Showing {matches.length} of {entries.length} inspections
          </p>
        </>
      )}
    </Page>
  );
}

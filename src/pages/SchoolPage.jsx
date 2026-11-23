import React, { useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Button,
  ButtonStrip,
  CircularLoader,
  IconAdd16,
  IconCalendar16,
  IconDelete16,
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
  MissingSchool,
  TypeTag,
} from "../components/InspectionLayout";
import { RowActions, TimePassedTag } from "../components/SchoolVisit";
import { VisitDialog } from "../components/VisitDialogs";
import { usePlanner } from "../hooks/usePlanner";
import { describeWhen, displayDate, displayWhen, groupPlans } from "../utils/plans";
import { usePreview, useSchoolPreview } from "../preview/PreviewContext";
import { useSchoolHistory } from "../hooks/useSchoolHistory";
import { summariseRecommendations } from "../utils/recommendations";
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
  const { school } = useSchoolPreview();
  if (!school) return <MissingSchool />;
  return <SchoolLog school={school} />;
}

function Visits({ school, onStart }) {
  const navigate = useNavigate();
  const planner = usePlanner();
  const [dialog, setDialog] = useState(null);
  const groups = groupPlans(
    planner.plans.filter((plan) => plan.schoolId === school.id),
    planner.today,
  );
  const rows = [
    ...groups.missed.map((plan) => ({ plan, state: "missed" })),
    ...groups.upcoming.map((plan) => ({ plan, state: "upcoming" })),
    ...groups.completed.map((plan) => ({ plan, state: "completed" })),
  ];
  if (!rows.length) return null;
  const base = "/schools/" + school.id;
  return (
    <>
      <PreviewTable
        label="Visits in your plan"
        columns={[
          { key: "when", label: "Visit", width: "220px" },
          { key: "status", label: "Status", width: "130px" },
          { key: "type", label: "Type", width: "120px" },
          { key: "note", label: "Note" },
          { key: "action", label: "Action", width: "330px", align: "right" },
        ]}
        rows={rows.map(({ plan, state }) => ({
          id: plan.id,
          when: (
            <div className={classes.cellStack}>
              {state === "completed"
                ? displayDate(plan.visited ?? plan.date)
                : displayWhen(plan)}
              <span className={state === "missed" ? classes.missed : classes.muted}>
                {state === "completed"
                  ? plan.visited && plan.visited !== plan.date
                    ? "Planned for " + displayDate(plan.date)
                    : "Planned and done"
                  : (state === "missed" ? "Missed " : "") +
                    describeWhen(plan.date, planner.today)}
              </span>
              {state === "upcoming" && <TimePassedTag plan={plan} />}
            </div>
          ),
          status: { missed: "Missed", upcoming: "Upcoming", completed: "Completed" }[
            state
          ],
          type: <TypeTag type={plan.type} />,
          note: plan.note || "—",
          action:
            state === "completed" ? (
              plan.eventId && (
                <Button
                  small
                  onClick={() =>
                    navigate(base + "/report?event=" + plan.eventId)
                  }
                >
                  View report
                </Button>
              )
            ) : (
              <RowActions>
                {state !== "completed" && (
                  <Button small primary onClick={() => onStart(plan)}>
                    Start inspection
                  </Button>
                )}
                <Button
                  small
                  icon={<IconCalendar16 />}
                  onClick={() => setDialog({ kind: "reschedule", plan })}
                >
                  Reschedule
                </Button>
                <Button
                  small
                  destructive
                  icon={<IconDelete16 />}
                  onClick={() => setDialog({ kind: "remove", plan })}
                >
                  Remove
                </Button>
              </RowActions>
            ),
        }))}
      />
      <VisitDialog
        dialog={dialog}
        school={school}
        today={planner.today}
        onClose={() => setDialog(null)}
      />
    </>
  );
}

function SchoolLog({ school }) {
  const navigate = useNavigate();
  const preview = usePreview();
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

  const parts = [school.path];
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
      <Visits
        school={school}
        onStart={(plan) => {
          preview.updateDraft(school, { type: plan.type });
          navigate(base + "/inspect");
        }}
      />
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
      {!loading && !error && entries.length > 0 && (
        <>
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
                    <span className={classes.muted}>{entry.ago}</span>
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

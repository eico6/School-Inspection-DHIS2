import React, { useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Button,
  ButtonStrip,
  CircularLoader,
  IconFileDocument16,
  IconSearch16,
  IconView16,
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
} from "../components/InspectionLayout";
import { SchoolVisitBar } from "../components/SchoolVisitBar";
import { useSchoolPreview } from "../preview/PreviewContext";
import { useSchoolHistory } from "../hooks/useSchoolHistory";
import { summariseRecommendations } from "../utils/recommendations";
import { RelativeTime } from "../components/RelativeTime";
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

function SchoolLog({ school }) {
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

  const parts = [school.path];
  if (!loading && !error) {
    parts.push(
      entries.length === 1 ? "1 inspection" : entries.length + " inspections",
    );
    parts.push(
      entries.length ? (
        <React.Fragment key="last-inspected">
          Last inspected <RelativeTime value={entries[0].iso} dateOnly />
        </React.Fragment>
      ) : "Never inspected",
    );
  }

  return (
    <Page>
      <BackLink />
      <Heading
        title={school.name}
        subtitle={parts.filter(Boolean).map((part, index) => (
          <React.Fragment key={index}>
            {index > 0 && " · "}{part}
          </React.Fragment>
        ))}
      >
        <ButtonStrip>
          <Button
            primary
            icon={<IconFileDocument16 />}
            onClick={() => navigate(base + "/inspect")}
          >
            Start inspection
          </Button>
        </ButtonStrip>
      </Heading>
      <SchoolVisitBar schoolId={school.id} />
      {loading && <CircularLoader aria-label="Loading" />}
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
                prefixIcon={<IconSearch16 />}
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
          <p className={classes.visuallyHidden} role="status">
            {matches.length === 1
              ? "1 report found"
              : matches.length + " reports found"}
          </p>
          {matches.length ? (
            <PreviewTable
              label="Inspection history"
              columns={[
                { key: "date", label: "Date", width: "20%" },
                { key: "inspector", label: "Inspector", width: "22%" },
                { key: "type", label: "Type", width: "16%" },
                {
                  key: "recommendations",
                  label: "Recommendations",
                  width: "26%",
                },
                {
                  key: "action",
                  label: "Action",
                  width: "16%",
                },
              ]}
              rows={matches.map((entry) => ({
                id: entry.id,
                date: (
                  <Link to={reportPath(entry)}>
                    <RelativeTime value={entry.iso} dateOnly />
                  </Link>
                ),
                inspector: entry.inspector ?? "—",
                type: entry.type ?? "—",
                recommendations: (
                  <RecommendationsCell
                    recommendations={entry.recommendations}
                  />
                ),
                action: (
                  <Button
                    small
                    icon={<IconView16 />}
                    aria-label={"View report from " + entry.date}
                    onClick={() => navigate(reportPath(entry))}
                  >
                    View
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

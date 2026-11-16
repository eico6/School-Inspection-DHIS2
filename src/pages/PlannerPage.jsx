import React, { useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Button,
  CircularLoader,
  IconAdd16,
  IconChevronLeft16,
  IconChevronRight16,
  InputField,
  SingleSelectField,
  SingleSelectOption,
  Tag,
  NoticeBox,
} from "@dhis2/ui";
import {
  Page,
  Heading,
  Panel,
  PreviewTable,
} from "../components/InspectionLayout";
import {
  DistrictFilter,
  PlannerTabs,
  PriorityCell,
  PrioritySummary,
  ReasonsCell,
  matchesFilters,
} from "../components/PriorityUi";
import { useSchools } from "../hooks/SchoolsProvider";
import { usePlans } from "../hooks/PlansProvider";
import { displayDate } from "../preview/PreviewContext";
import { nextPlanBySchool, describeWhen } from "../utils/plans";
import { byPriority } from "../utils/priority";
import searchIcon from "../assets/inspection/search.svg";
import classes from "../App.module.css";
import styles from "./PlannerPage.module.css";

const PAGE_SIZE = 10;

function PlannedCell({ entry }) {
  if (!entry) return <span className={classes.muted}>Not planned</span>;
  const { plan, state } = entry;
  return (
    <div className={classes.cellStack}>
      <span>
        {displayDate(plan.date)}
        {plan.time ? " · " + plan.time : ""}
      </span>
      {state === "missed" ? (
        <span>
          <Tag negative>Missed</Tag>
        </span>
      ) : (
        <span className={classes.muted}>{describeWhen(plan.date)}</span>
      )}
    </div>
  );
}

export function PlannerPage() {
  const navigate = useNavigate();
  const { schools, areas, loading, error, refetch } = useSchools();
  const { plans } = usePlans();
  const planned = nextPlanBySchool(plans);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("any");
  const [priority, setPriority] = useState("any");
  const [areaId, setAreaId] = useState("all");
  const [district, setDistrict] = useState("all");
  const [page, setPage] = useState(1);

  const query = search.trim().toLowerCase();
  const matches = schools
    .filter(
      (school) =>
        matchesFilters(school, { query, priority, areaId, district }) &&
        (filter === "any" ||
          (filter === "never" ? !school.date : school.suggested === filter)),
    )
    .sort(byPriority);

  const pageCount = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const first = (currentPage - 1) * PAGE_SIZE;
  const visible = matches.slice(first, first + PAGE_SIZE);

  const columns = [
    { key: "school", label: "School" },
    { key: "priority", label: "Priority", width: "110px" },
    { key: "why", label: "Why it needs a visit", width: "280px" },
    { key: "last", label: "Last inspection", width: "170px" },
    { key: "planned", label: "Planned visit", width: "160px" },
    { key: "action", label: "Action", width: "260px", align: "right" },
  ];

  let subtitle = "Loading schools…";
  if (!loading && !error) {
    subtitle =
      areas.map((area) => area.displayName).join(", ") +
      " · " +
      schools.length +
      " schools";
  } else if (error) {
    subtitle = "Schools could not be loaded";
  }

  return (
    <Page>
      <Heading title="Assigned schools" subtitle={subtitle}>
        <Button
          primary
          icon={<IconAdd16 />}
          onClick={() => navigate("/inspect")}
        >
          New inspection
        </Button>
      </Heading>
      <PlannerTabs />
      {!loading && !error && <PrioritySummary schools={schools} />}
      <Panel>
        <div className={styles.filters}>
          <InputField
            label="Search schools"
            name="search-schools"
            value={search}
            onChange={({ value }) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="School name or code"
            prefixIcon={<img src={searchIcon} alt="" />}
          />
          <SingleSelectField
            label="Last inspection"
            selected={filter}
            onChange={({ selected }) => {
              setFilter(selected);
              setPage(1);
            }}
          >
            <SingleSelectOption value="any" label="Any" />
            <SingleSelectOption value="Follow-up" label="Within 6 months" />
            <SingleSelectOption
              value="Routine"
              label="More than 6 months or never"
            />
            <SingleSelectOption value="never" label="Never inspected" />
          </SingleSelectField>
          <SingleSelectField
            label="Priority"
            selected={priority}
            onChange={({ selected }) => {
              setPriority(selected);
              setPage(1);
            }}
          >
            <SingleSelectOption value="any" label="Any" />
            <SingleSelectOption value="High" label="High" />
            <SingleSelectOption value="Medium" label="Medium" />
            <SingleSelectOption value="Low" label="Low" />
            <SingleSelectOption value="No data" label="No data (never inspected)" />
          </SingleSelectField>
          {areas.length > 1 && (
            <SingleSelectField
              label="Area"
              selected={areaId}
              onChange={({ selected }) => {
                setAreaId(selected);
                setDistrict("all");
                setPage(1);
              }}
            >
              <SingleSelectOption
                value="all"
                label={`All areas (${schools.length})`}
              />
              {areas.map((area) => (
                <SingleSelectOption
                  key={area.id}
                  value={area.id}
                  label={`${area.displayName} (${
                    schools.filter((school) => school.areaId === area.id).length
                  })`}
                />
              ))}
            </SingleSelectField>
          )}
          <DistrictFilter
            schools={schools.filter(
              (school) => areaId === "all" || school.areaId === areaId,
            )}
            value={district}
            onChange={(value) => {
              setDistrict(value);
              setPage(1);
            }}
          />
        </div>
      </Panel>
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
      {!loading && !error && !matches.length && (
        <NoticeBox title="No matching schools">
          Try another school name or filter.
        </NoticeBox>
      )}
      {!loading && !error && matches.length > 0 && (
        <>
          <PreviewTable
            label="Assigned schools"
            columns={columns}
            rows={visible.map((school) => ({
              id: school.id,
              school: (
                <div className={classes.cellStack}>
                  <Link to={"/schools/" + school.id}>{school.name}</Link>
                  <span className={classes.muted}>{school.path}</span>
                </div>
              ),
              priority: <PriorityCell priority={school.priority} />,
              why: <ReasonsCell priority={school.priority} />,
              last: school.date ? (
                <div className={classes.cellStack}>
                  {school.date}
                  <span className={classes.muted}>
                    {school.type ? school.type + " · " : ""}
                    {school.ago}
                  </span>
                </div>
              ) : (
                <Tag>Never inspected</Tag>
              ),
              planned: <PlannedCell entry={planned.get(school.id)} />,
              action: (
                <div className={styles.actions}>
                  <Button
                    small
                    onClick={() => navigate("/plan/new?school=" + school.id)}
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
                </div>
              ),
            }))}
          />
          <div className={classes.actions}>
            <span className={classes.muted}>
              Showing {first + 1}–{first + visible.length} of {matches.length}{" "}
              schools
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
      )}
    </Page>
  );
}

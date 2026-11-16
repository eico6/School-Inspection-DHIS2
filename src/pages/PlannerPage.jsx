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
  TypeTag,
} from "../components/InspectionLayout";
import { OutboxPanel, LastSent } from "../components/OutboxPanel";
import { useSchools } from "../hooks/SchoolsProvider";
import { byVisitPriority } from "../utils/schools";
import searchIcon from "../assets/inspection/search.svg";
import classes from "../App.module.css";
import styles from "./PlannerPage.module.css";
const PAGE_SIZE = 10;

export function PlannerPage() {
  const navigate = useNavigate();
  const { schools, areas, loading, error, savedAt, refetch } = useSchools();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("any");
  const [area,setArea] = useState("all");
  const [page, setPage] = useState(1);

  const query = search.trim().toLowerCase();
  const matches = schools
    .filter(
      (school) =>
        (school.name.toLowerCase().includes(query) ||
          school.code.toLowerCase().includes(query)) &&
        (area === "all" || school.areaId === area) &&
        (filter === "any" ||
          (filter === "never" ? !school.date : school.suggested === filter)),
    )
    .sort(byVisitPriority);

  const pageCount = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const first = (currentPage - 1) * PAGE_SIZE;
  const visible = matches.slice(first, first + PAGE_SIZE);

  const columns = [
    { key: "school", label: "School" },
    { key: "last", label: "Last inspection", width: "190px" },
    { key: "type", label: "Type last time", width: "150px" },
    { key: "next", label: "Suggested next", width: "170px" },
    { key: "action", label: "Action", width: "180px", align: "right" },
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
              <Panel>
          <div
            className={
              classes.filters + (areas.length > 1 ? " " + styles.withArea : "")
            }
          >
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
            {areas.length > 1 && (
              <SingleSelectField
                label="Area"
                selected={area}
                onChange={({ selected }) => {
                  setArea(selected);
                  setPage(1);
                }}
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
              last: school.date ? (
                <div className={classes.cellStack}>
                  {school.date}
                  <span className={classes.muted}>{school.ago}</span>
                </div>
              ) : (
                <Tag>Never</Tag>
              ),
              type: school.type ?? "—",
              next: <TypeTag type={school.suggested} />,
              action: (
                <Button
                  small
                  onClick={() => navigate("/schools/" + school.id + "/inspect")}
                >
                  Start inspection
                </Button>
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

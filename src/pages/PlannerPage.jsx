import React, { useState } from "react";
import { Link, useNavigate } from "react-router";
import {
  Button,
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
import { schools } from "../preview/data";
import searchIcon from "../assets/inspection/search.svg";
import classes from "../App.module.css";

export function PlannerPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("any");
  const matches = schools.filter(
    (school) =>
      school.name.toLowerCase().includes(search.trim().toLowerCase()) &&
      (filter === "any" ||
        (filter === "never" ? !school.date : school.suggested === filter)),
  );
  const columns = [
    { key: "school", label: "School" },
    { key: "last", label: "Last inspection", width: "190px" },
    { key: "type", label: "Type last time", width: "150px" },
    { key: "next", label: "Suggested next", width: "170px" },
    { key: "action", label: "Action", width: "180px", align: "right" },
  ];
  return (
    <Page>
      <Heading title="Assigned schools" subtitle="Example district · 6 schools">
        <Button
          primary
          icon={<IconAdd16 />}
          onClick={() => navigate("/inspect")}
        >
          New inspection
        </Button>
      </Heading>
      <Panel>
        <div className={classes.filters}>
          <InputField
            label="Search schools"
            name="search-schools"
            value={search}
            onChange={({ value }) => setSearch(value)}
            placeholder="School name or code"
            prefixIcon={<img src={searchIcon} alt="" />}
          />
          <SingleSelectField
            label="Last inspection"
            selected={filter}
            onChange={({ selected }) => setFilter(selected)}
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
      {matches.length ? (
        <PreviewTable
          label="Assigned schools"
          columns={columns}
          rows={matches.map((school) => ({
            id: school.id,
            school: (
              <div className={classes.cellStack}>
                <Link to={"/schools/" + school.id}>{school.name}</Link>
                <span className={classes.muted}>
                  Example district / {school.name}
                </span>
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
      ) : (
        <NoticeBox title="No matching schools">
          Try another school name or filter.
        </NoticeBox>
      )}
      <div className={classes.actions}>
        <span className={classes.muted}>
          Showing {matches.length} of 6 example schools
        </span>
        <div className={classes.inline}>
          <Button small disabled icon={<IconChevronLeft16 />}>
            Previous page
          </Button>
          <span>Page 1 of 1</span>
          <Button small disabled icon={<IconChevronRight16 />}>
            Next page
          </Button>
        </div>
      </div>
    </Page>
  );
}

import React, { useState } from "react";
import { useDataQuery } from "@dhis2/app-runtime";
import {
  CircularLoader,
  InputField,
  Menu,
  MenuItem,
  NoticeBox,
  SingleSelectField,
  SingleSelectOption,
  Table,TableHead,TableRowHead,TableCellHead,TableBody,TableRow, TableCell, Button, Tag,
} from "@dhis2/ui";
import { useNavigate } from "react-router";
import classes from "./PlannerPage.module.css";
import { SchoolTable } from "../components/SchoolTable";

// The areas (districts) the logged-in inspector is assigned to in DHIS2,
// with the schools directly under each area.
const query = {
  me: {
    resource: "me",
    params: {
      fields: "organisationUnits[id,displayName,children[id,displayName]]",
    },
  },
};

const byName = (a, b) => a.displayName.localeCompare(b.displayName);

export function PlannerPage() {
  const navigate = useNavigate();
  const { loading, error, data } = useDataQuery(query);
  const [areaId, setAreaId] = useState(null);
  const [search, setSearch] = useState("");

  let content;

  if (loading) {
    content = <CircularLoader small />;
  } else if (error) {
    content = (
      <NoticeBox error title="Could not load schools">
        {error.message}
      </NoticeBox>
    );
  } else if (data.me.organisationUnits.length === 0) {
    content = (
      <NoticeBox title="No schools assigned">
        Your DHIS2 user is not assigned to any area.
      </NoticeBox>
    );
  } else {
    const areas = [...data.me.organisationUnits].sort(byName);
    const area = areas.find((a) => a.id === areaId) ?? areas[0];
    const term = search.trim().toLowerCase();
    const schools = [...(area.children ?? [])]
      .filter((school) => school.displayName.toLowerCase().includes(term))
      .sort(byName);

    content = (
      <>
        <div className={classes.filters}>
          <SingleSelectField
            label="Area"
            selected={area.id}
            onChange={({ selected }) => setAreaId(selected)}
          >
            {areas.map((a) => (
              <SingleSelectOption key={a.id} value={a.id} label={a.displayName} />
            ))}
          </SingleSelectField>
          <InputField
            label="Search school"
            value={search}
            onChange={({ value }) => setSearch(value)}
          />
        </div>
        <p className={classes.count}>{schools.length} schools</p>
        {schools.length === 0 ? (
          <NoticeBox title="No matching schools">Try another name.</NoticeBox>
        ) : (
          <Table>
            <TableHead>
              <TableRowHead>
                <TableCellHead>School</TableCellHead>
                <TableCellHead>Last Inspection</TableCellHead> 
                <TableCellHead>Suggested next</TableCellHead>
                <TableCellHead>Action</TableCellHead>
              </TableRowHead>
            </TableHead>
            <TableBody>
            {schools.map((school) => (
              <TableRow key={school.id} >
                <TableCell> 
                  <a
                    href={`#/schools/${school.id}`}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(`/schools/${school.id}`);
    }}
  >
    {school.displayName}
  </a>
  </TableCell>
            {/* Add in the function showing the last inspection and suggested next (Routine or Follow-up) later */}
                <TableCell>
                  <Button small onClick={() => navigate(`/schools/${school.id}/inspect`)}>
                Start Inspection
                </Button>
              </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        )}
      </>
    );
  }

  return (
    <div>
      <h1>Schools</h1>
      {content}
    </div>
  );
}

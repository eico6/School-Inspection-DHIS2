import React from "react";
import { useDataQuery } from "@dhis2/app-runtime";
import {
  Button,
  CircularLoader,
  NoticeBox,
  Table,
  TableBody,
  TableCell,
  TableCellHead,
  TableHead,
  TableRow,
  TableRowHead,
  Tag,
} from "@dhis2/ui";
import { useNavigate } from "react-router";
import {
  PROGRAM_ID,
  daysSince,
  formatAgo,
  formatDate,
  suggestNextType,
} from "../utils/inspection";

// All inspection events under one area, newest first. Only two fields are
// requested to keep the response small.
const query = {
  events: {
    resource: "tracker/events",
    params: ({ areaId }) => ({
      program: PROGRAM_ID,
      orgUnit: areaId,
      orgUnitMode: "DESCENDANTS",
      order: "occurredAt:desc",
      fields: "orgUnit,occurredAt",
      pageSize: 1000,
    }),
  },
};

// Events come back newest first, so the first one seen per school is its
// latest inspection.
function latestBySchool(events) {
  const latest = {};
  for (const event of events) {
    if (!latest[event.orgUnit]) {
      latest[event.orgUnit] = event.occurredAt;
    }
  }
  return latest;
}

export function SchoolTable({ areaId, schools }) {
  const navigate = useNavigate();
  const { loading, error, data } = useDataQuery(query, {
    variables: { areaId },
  });

  // The response key is "events" on DHIS2 2.41+ and "instances" on older servers.
  const events = data?.events?.events ?? data?.events?.instances ?? [];
  const latest = latestBySchool(events);

  return (
    <>
      {loading && <CircularLoader small />}
      {error && (
        <NoticeBox warning title="Could not load previous inspections">
          {error.message}
        </NoticeBox>
      )}
      <Table>
        <TableHead>
          <TableRowHead>
            <TableCellHead>School</TableCellHead>
            <TableCellHead>Last inspection</TableCellHead>
            <TableCellHead>Suggested next</TableCellHead>
            <TableCellHead>Action</TableCellHead>
          </TableRowHead>
        </TableHead>
        <TableBody>
          {schools.map((school) => {
            const last = latest[school.id];
            const days = last ? daysSince(last) : null;
            const suggested = suggestNextType(last);

            return (
              <TableRow key={school.id}>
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
                <TableCell>
                  {loading || error
                    ? "—"
                    : last
                      ? `${formatDate(last)} (${formatAgo(days)})`
                      : "Never inspected"}
                </TableCell>
                <TableCell>
                  {loading || error ? (
                    "—"
                  ) : (
                    <Tag neutral={suggested === "Routine"}>{suggested}</Tag>
                  )}
                </TableCell>
                <TableCell>
                  <Button
                    small
                    onClick={() => navigate(`/schools/${school.id}/inspect`)}
                  >
                    Start inspection
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </>
  );
}

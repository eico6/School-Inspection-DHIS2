import React from "react";
import { useDataQuery } from "@dhis2/app-runtime";
import { Button, ButtonStrip, CircularLoader, NoticeBox,  Table,TableHead,TableRowHead,TableCellHead,TableBody,TableRow, TableCell, Tag, } from "@dhis2/ui";
import { useNavigate, useParams } from "react-router";
import {
  PROGRAM_ID,
  daysSince,
  formatAgo,
  formatDate,
  formatValue,
  suggestNextType,
} from "../utils/inspection.js";

const query = {
  school: {
    resource: "organisationUnits",
    id: ({ id }) => id,
    params: { fields: "id,displayName" },
  },
  events: {
    resource: "tracker/events",
    params: ({ id }) => ({
      program: PROGRAM_ID,
      orgUnit: id,
      order: "occurredAt:desc",
      fields: "event,occurredAt,dataValues[dataElement,value]",
      pageSize: 1,
    }),
  },
  program: {
    resource: "programs",
    id: PROGRAM_ID,
    params: {
      fields:
        "programStages[programStageDataElements[dataElement[id,displayName]]]",
    },
  },
};
 
// Question names and their order in the program form, keyed by question id.
function questionInfo(program) {
  const names = {};
  const order = {};
  let index = 0;
  for (const stage of program.programStages ?? []) {
    for (const item of stage.programStageDataElements ?? []) {
      names[item.dataElement.id] = item.dataElement.displayName;
      order[item.dataElement.id] = index++;
    }
  }
  return { names, order };
}
export function SchoolPage() {
  const { schoolId } = useParams();
  const navigate = useNavigate();
  const { loading, error, data } = useDataQuery(query, {
    variables: { id: schoolId },
  });

  if (loading) return <CircularLoader small />;
  if (error) {
    return (
      <NoticeBox error title="Could not load school">
        {error.message}
      </NoticeBox>
    );
  }
const events = data.events?.events ?? data.events?.instances ?? [];
  const last = events[0];
  const { names, order } = questionInfo(data.program);
  const answers = [...(last?.dataValues ?? [])].sort(
    (a, b) => (order[a.dataElement] ?? 9999) - (order[b.dataElement] ?? 9999),
  );
  const suggested = suggestNextType(last?.occurredAt);
  return (
    <div>
      <h1>{data.school.displayName}</h1>
 
      <h2>Last inspection</h2>
      {last ? (
        <p>
          {formatDate(last.occurredAt)} ({formatAgo(daysSince(last.occurredAt))})
        </p>
      ) : (
        <p>This school has not been inspected yet.</p>
      )}
      <p>
        Suggested next: <Tag neutral={suggested === "Routine"}>{suggested}</Tag>
      </p>
 
      {answers.length > 0 && (
        <Table>
          <TableHead>
            <TableRowHead>
              <TableCellHead>Question</TableCellHead>
              <TableCellHead>Answer last time</TableCellHead>
            </TableRowHead>
          </TableHead>
          <TableBody>
            {answers.map((answer) => (
              <TableRow key={answer.dataElement}>
                <TableCell>{names[answer.dataElement] ?? answer.dataElement}</TableCell>
                <TableCell>{formatValue(answer.value)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
 
      <ButtonStrip>
        <Button primary onClick={() => navigate(`/schools/${schoolId}/inspect`)}>
          Start inspection
        </Button>
        <Button onClick={() => navigate("/")}>Back to schools</Button>
      </ButtonStrip>
    </div>
  );
}
 
import React from "react";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableColumnHeader,
  DataTableHead,
  DataTableRow,
  IconArrowDown16,
  IconArrowUp16,
  colors,
} from "@dhis2/ui";
import {
  formatAnswer,
  isAnswered,
  isNotApplicable,
} from "../utils/form";
import { censusDifference, formatCensus } from "../utils/census";
import classes from "../App.module.css";

// The light blue behind the column of this inspection (its header is darker,
// see .currentHeader).
const CURRENT_TINT = "#F2F7FC";

// A question with the questions that belong to it (its condition rating, or
// the clean and secure classrooms), in form order: [[question, condition], …].
function groupsOf(section) {
  const ids = new Set(section.fields.map((field) => field.id));
  return section.fields
    .filter((field) => !(field.dependsOn && ids.has(field.dependsOn)))
    .map((main) => [
      main,
      ...section.fields.filter((field) => field.dependsOn === main.id),
    ]);
}

// How the answer changed since the last inspection, only when it did:
// numbers show +2 or −2 with an arrow, a Yes/No or a condition rating shows
// just the arrow. Green is up (improved or more), red is down.
function change(field, answer, before) {
  if (!isAnswered(answer) || !isAnswered(before)) return null;
  let direction = 0;
  let amount = null;
  if (field.kind === "number") {
    amount = Math.round((Number(answer) - Number(before)) * 100) / 100;
    direction = Math.sign(amount);
  } else if (field.kind === "boolean") {
    direction = answer === before ? 0 : answer === "true" ? 1 : -1;
  } else if (field.kind === "choice" && field.dependsOn) {
    direction = Math.sign(Number(answer) - Number(before)) || 0;
  }
  if (!direction || Number.isNaN(direction)) return null;
  return { direction, amount: amount === null ? null : Math.abs(amount) };
}

// The answers of one section of the inspection before it is submitted:
//   Question | This inspection | Last inspection | School records <year>
// The question and its condition are grouped on the left. The last inspection
// column is there when the school has one, the school records column when the
// census has a value for a question of the section.
export function ReviewTable({ section, answers, previous, census, label }) {
  const before = previous?.values ?? {};
  const years = [
    ...new Set(
      section.fields.map((field) => census[field.id]?.year).filter(Boolean),
    ),
  ].sort();
  const columns = [
    { key: "question", label: "Question" },
    { key: "current", label: "This inspection", width: "28%" },
    previous && { key: "previous", label: "Last inspection", width: "22%" },
    years.length > 0 && {
      key: "records",
      label: "School records " + years.join(", "),
      width: "22%",
    },
  ].filter(Boolean);

  return (
    <div className={classes.tableWrap} role="region" aria-label={label} tabIndex={0}>
      <DataTable aria-label={label}>
        <DataTableHead>
          <DataTableRow>
            {columns.map((column) => (
              <DataTableColumnHeader
                key={column.key}
                width={column.width}
                className={
                  column.key === "current" ? classes.currentHeader : undefined
                }
              >
                {column.label}
              </DataTableColumnHeader>
            ))}
          </DataTableRow>
        </DataTableHead>
        <DataTableBody>
          {groupsOf(section).flatMap((group) =>
            group.map((field, index) => {
              const answer = answers[field.id];
              const notApplicable = isNotApplicable(section, field, answers);
              const difference =
                !notApplicable && censusDifference(field, answer, census[field.id]);
              const moved = !notApplicable
                ? change(field, answer, before[field.id])
                : null;
              const record = census[field.id];
              const isCondition = index > 0 && field.kind === "choice";
              return (
                <DataTableRow key={field.id} id={"answer-" + field.id}>
                  <DataTableCell
                    backgroundColor={difference ? colors.yellow050 : undefined}
                  >
                    {isCondition ? (
                      <span className={classes.muted}>Condition</span>
                    ) : index === 0 ? (
                      <strong>{field.label}</strong>
                    ) : (
                      field.label
                    )}
                  </DataTableCell>
                  <DataTableCell
                    className={classes.currentCell}
                    backgroundColor={
                      difference ? colors.yellow050 : CURRENT_TINT
                    }
                  >
                    {notApplicable ? (
                      <span className={classes.muted}>Not applicable</span>
                    ) : isAnswered(answer) ? (
                      <>
                        <span>
                          {formatAnswer(field, answer)}
                          {moved && (
                            <span
                              className={
                                classes.change +
                                " " +
                                (moved.direction > 0 ? classes.up : classes.down)
                              }
                            >
                              <span aria-hidden="true">
                                {moved.direction > 0 ? (
                                  <IconArrowUp16 />
                                ) : (
                                  <IconArrowDown16 />
                                )}
                                {moved.amount !== null &&
                                  (moved.direction > 0 ? "+" : "−") +
                                    moved.amount}
                              </span>
                              <span className={classes.visuallyHidden}>
                                {", " +
                                  (moved.direction > 0 ? "up" : "down") +
                                  (moved.amount !== null
                                    ? " " + moved.amount
                                    : "") +
                                  " since the last inspection"}
                              </span>
                            </span>
                          )}
                        </span>
                        {difference && (
                          <span className={classes.censusDifference}>
                            {difference}
                          </span>
                        )}
                      </>
                    ) : (
                      <span className={classes.muted}>Not answered</span>
                    )}
                  </DataTableCell>
                  {previous && (
                    <DataTableCell
                      backgroundColor={difference ? colors.yellow050 : undefined}
                    >
                      <span className={classes.muted}>
                        {isAnswered(before[field.id])
                          ? formatAnswer(field, before[field.id])
                          : "—"}
                      </span>
                    </DataTableCell>
                  )}
                  {years.length > 0 && (
                    <DataTableCell
                      backgroundColor={difference ? colors.yellow050 : undefined}
                    >
                      <span className={classes.muted}>
                        {record ? formatCensus(field, record) : "—"}
                      </span>
                    </DataTableCell>
                  )}
                </DataTableRow>
              );
            }),
          )}
        </DataTableBody>
      </DataTable>
    </div>
  );
}

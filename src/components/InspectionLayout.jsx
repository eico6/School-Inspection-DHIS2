import React from "react";
import { Link } from "react-router";
import {
  Button,
  CircularLoader,
  DataTable,
  DataTableHead,
  DataTableBody,
  DataTableRow,
  DataTableColumnHeader,
  DataTableCell,
  IconCheckmark16,
  IconChevronLeft16,
  NoticeBox,
  Tag,
} from "@dhis2/ui";
import { displayDate } from "../preview/PreviewContext";
import { useSchools } from "../hooks/SchoolsProvider";
import classes from "../App.module.css";

export function Page({ children, size = "wide" }) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={classes.page + " " + classes[size]}
    >
      {children}
    </main>
  );
}
export function Heading({ title, subtitle, children }) {
  return (
    <header className={classes.heading}>
      <div>
        <h1 tabIndex={-1}>{title}</h1>
        {subtitle && <p className={classes.muted}>{subtitle}</p>}
      </div>
      {children}
    </header>
  );
}
export function Panel({ title, children, action, flush = false }) {
  return (
    <section className={classes.panel + (flush ? " " + classes.flush : "")}>
      {title && (
        <div className={classes.panelHeading}>
          <h2>{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
export function BackLink({ to = "/", children = "Assigned schools" }) {
  return (
    <Link className={classes.backLink} to={to}>
      <IconChevronLeft16 />
      {children}
    </Link>
  );
}
export function TypeTag({ type }) {
  return <Tag neutral={type === "Follow-up"}>{type}</Tag>;
}
export function StatusTag({ status }) {
  return <Tag positive={status === "DONE"}>{status}</Tag>;
}
export function Steps({ school, type, active }) {
  const base = school ? "/schools/" + school.id : "";
  const steps = [
    {
      id: "start",
      label: "Start",
      path: school ? base + "/inspect" : "/inspect",
    },
    ...(type === "Routine"
      ? []
      : [
          {
            id: "previous",
            label: "Previous recommendations",
            path: base + "/inspect/previous",
          },
        ]),
    { id: "form", label: "Inspection form", path: base + "/inspect/form" },
    {
      id: "recommendations",
      label: "Recommendations",
      path: base + "/inspect/recommendations",
    },
    { id: "review", label: "Review & submit", path: base + "/review" },
  ];
  const current = steps.findIndex((step) => step.id === active);
  return (
    <nav aria-label="Inspection progress">
      <ol className={classes.steps}>
        {steps.map((step, index) => (
          <li
            key={step.id}
            className={
              (index < current ? classes.completed : "") +
              " " +
              (index === current ? classes.current : "")
            }
          >
            <Link
              to={step.path}
              aria-current={index === current ? "step" : undefined}
              onClick={(event) => {
                if (!school && index > 0) event.preventDefault();
              }}
              aria-disabled={!school && index > 0}
            >
              <span className={classes.marker}>
                {index < current ? <IconCheckmark16 /> : index + 1}
              </span>
              {step.label}
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}
export function WorkflowHeading({ title, school, draft, active }) {
  return (
    <>
      <Heading
        title={title}
        subtitle={school.name + " · " + displayDate(draft.date)}
      >
        <TypeTag type={draft.type} />
      </Heading>
      <Steps school={school} type={draft.type} active={active} />
    </>
  );
}
export function Actions({ children, back }) {
  return (
    <div className={classes.actions}>
      {back ?? <span />}
      <div className={classes.inline}>{children}</div>
    </div>
  );
}
export function PreviewTable({ columns, rows, label }) {
  return (
    <div
      className={classes.tableWrap}
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      <div
        className={
          columns.length > 3 ? classes.wideTable : classes.compactTable
        }
      >
        <DataTable aria-label={label}>
          <DataTableHead>
            <DataTableRow>
              {columns.map((column) => (
                <DataTableColumnHeader
                  key={column.key}
                  width={column.width}
                  align={column.align}
                >
                  {column.label}
                </DataTableColumnHeader>
              ))}
            </DataTableRow>
          </DataTableHead>
          <DataTableBody>
            {rows.map((row) => (
              <DataTableRow key={row.id}>
                {columns.map((column) => (
                  <DataTableCell
                    key={column.key}
                    align={column.align}
                    width={column.width}
                  >
                    {row[column.key]}
                  </DataTableCell>
                ))}
              </DataTableRow>
            ))}
          </DataTableBody>
        </DataTable>
      </div>
    </div>
  );
}
export function MissingSchool() {
  const { loading, error, refetch } = useSchools();
  if (loading) {
    return (
      <Page>
        <CircularLoader />
      </Page>
    );
  }
  if (error) {
    return (
      <Page>
        <BackLink />
        <NoticeBox error title="Could not load your schools">
          {error.message}
          <div>
            <Button small onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        </NoticeBox>
      </Page>
    );
  }
  return (
    <Page>
      <Heading
        title="School not found"
        subtitle="This school is not in your assigned areas, or the link is wrong."
      />
      <BackLink />
    </Page>
  );
}
export function BackButton({ onClick, children }) {
  return (
    <Button onClick={onClick} icon={<IconChevronLeft16 />}>
      {children}
    </Button>
  );
}

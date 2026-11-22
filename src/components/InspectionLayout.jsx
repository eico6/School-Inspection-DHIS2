import React, { useId, useState } from "react";
import { Link, useNavigate } from "react-router";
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
  IconChevronDown16,
  IconChevronLeft16,
  IconChevronUp16,
  NoticeBox,
  Tag,
} from "@dhis2/ui";
import { displayDate } from "../preview/PreviewContext";
import { useSchools } from "../hooks/SchoolsProvider";
import { useFormGate } from "../hooks/useFormGate";
import { useMediaQuery } from "../hooks/useMediaQuery";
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
// A flush panel whose body the user can open and close. @dhis2/ui has no
// accordion, so this is a heading button with aria-expanded.
export function CollapsiblePanel({
  title,
  action,
  children,
  defaultOpen = true,
}) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <section className={classes.panel + " " + classes.flush}>
      <div className={classes.panelHeading}>
        <h2>
          <button
            type="button"
            className={classes.collapseButton}
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={() => setOpen(!open)}
          >
            {open ? <IconChevronUp16 /> : <IconChevronDown16 />}
            {title}
          </button>
        </h2>
        {action}
      </div>
      <div id={bodyId} hidden={!open}>
        {children}
      </div>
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
  // Steps after the form cannot be reached until the form is complete.
  const gate = useFormGate(school);
  const navigate = useNavigate();
  const locked = (step) =>
    (step.id === "recommendations" || step.id === "review") && !gate.complete;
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
                if (school && locked(step)) {
                  event.preventDefault();
                  // The form section shows what is missing in a notice box.
                  // Not loaded yet: the step stays locked until it is.
                  if (gate.firstIncomplete) {
                    navigate(gate.formPath(gate.firstIncomplete), {
                      state: { showErrors: true },
                    });
                  }
                }
              }}
              aria-disabled={(!school && index > 0) || (school && locked(step))}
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
// columns: [{ key, label, width, align, sortDirection, onSort, hideOnPhone }].
// A column with `hideOnPhone` is left out on phone-sized screens. A column
// with `onSort` gets the sort button of DataTableColumnHeader;
// sortDirection is "asc", "desc" or "default" (not sorted by this column).
// On narrow screens the columns lose their set widths (a set width is also
// the column's minimum), so text and buttons wrap instead of the table
// scrolling sideways. Wide tables (more than three columns, 960px on desktop)
// wrap below 1024px, compact ones (640px) below 800px. The same breakpoints
// are in App.module.css.
export function PreviewTable({ columns: allColumns, rows, label }) {
  const wide = allColumns.length > 3;
  const narrow = useMediaQuery(
    wide ? "(max-width: 1023px)" : "(max-width: 800px)",
  );
  const phone = useMediaQuery("(max-width: 600px)");
  const widthOf = (column) => (narrow ? undefined : column.width);
  const columns = phone
    ? allColumns.filter((column) => !column.hideOnPhone)
    : allColumns;
  return (
    <div
      className={classes.tableWrap}
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      <div
        className={
          wide ? classes.wideTable : classes.compactTable
        }
      >
        <DataTable aria-label={label}>
          <DataTableHead>
            <DataTableRow>
              {columns.map((column) => (
                <DataTableColumnHeader
                  key={column.key}
                  width={widthOf(column)}
                  align={column.align}
                  {...(column.onSort
                    ? {
                        name: column.key,
                        sortDirection: column.sortDirection ?? "default",
                        sortIconTitle: "Sort by " + column.label.toLowerCase(),
                        onSortIconClick: ({ direction }) =>
                          column.onSort(direction),
                      }
                    : {})}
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
                    width={widthOf(column)}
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

import React, { useEffect, useId, useState } from "react";
import { explainProblem } from "../utils/plans";
import { useDhis2ConnectionStatus } from "@dhis2/app-runtime";
import { Link, useNavigate } from "react-router";
import {
  Button,
  Card,
  CircularLoader,
  colors,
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
import classes from "../App.module.css";

export function Page({ children, size = "wide" }) {
  const { isConnected } = useDhis2ConnectionStatus();
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={classes.page + " " + classes[size]}
    >
      {!isConnected && (
        <div role="status">
          <NoticeBox warning title="You are offline">
            You can keep working. Save a draft to keep your unfinished work. 
            Completed inspections will be sent automatically 
            once you’re back online.
          </NoticeBox>
        </div>
      )}
      {children}
    </main>
  );
}
const APP_TITLE = "School Inspection";

export function usePageTitle(title) {
  useEffect(() => {
    if (!title) return undefined;
    document.title = title + " · " + APP_TITLE;
    return () => {
      document.title = APP_TITLE;
    };
  }, [title]);
}

export function Heading({ title, subtitle, children }) {
  usePageTitle(typeof title === "string" ? title : undefined);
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
// A DHIS2 Card with an optional heading. `flush` drops the padding, for
// panels that hold a table.
export function Panel({ title, children, action, flush = false }) {
  return (
    <Card className={classes.card}>
      <section className={classes.panel + (flush ? " " + classes.flush : "")}>
        {title && (
          <div className={classes.panelHeading}>
            <h2 tabIndex={-1}>{title}</h2>
            {action}
          </div>
        )}
        {children}
      </section>
    </Card>
  );
}
// A flush panel whose body the user can open and close. @dhis2/ui has no
// accordion, so this is a heading button with aria-expanded.
export function CollapsiblePanel({
  title,
  action,
  children,
  defaultOpen = true,
  open: controlledOpen,
  onToggle,
}) {
  const [localOpen, setLocalOpen] = useState(defaultOpen);
  const open = controlledOpen ?? localOpen;
  const bodyId = useId();
  return (
    <Card className={classes.card}>
      <section className={classes.panel + " " + classes.flush}>
        <div className={classes.panelHeading}>
          <h2>
            <button
              type="button"
              className={classes.collapseButton}
              aria-expanded={open}
              aria-controls={bodyId}
              onClick={() => {
                setLocalOpen(!open);
                onToggle?.(!open);
              }}
            >
              {open ? (
                <IconChevronUp16 aria-hidden="true" />
              ) : (
                <IconChevronDown16 aria-hidden="true" />
              )}
              {title}
            </button>
          </h2>
          {action}
        </div>
        <div id={bodyId} hidden={!open}>
          {children}
        </div>
      </section>
    </Card>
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
  const done = status === "DONE";
  return <Tag positive={done}>{done ? "Done" : "Not done"}</Tag>;
}
export function Steps({ school, type, active }) {
  const base = school ? "/schools/" + school.id : "";
  const steps = [
    {
      id: "start",
      label: "Start",
      path: school ? base + "/inspect" : "/inspect",
    },
    // Earlier recommendations are ticked in a Follow-up, and in any inspection
    // of a school that still has open ones.
    ...(type === "Routine" && !(school?.openRecommendations > 0)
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
// columns: [{ key, label, width, align, sortDirection, onSort }]. A column
// with `onSort` gets the sort button of DataTableColumnHeader;
// sortDirection is "asc", "desc" or "default" (not sorted by this column).
export function PreviewTable({ columns, rows, label, tableClassName }) {
  return (
    <div
      className={classes.tableWrap}
      role="region"
      aria-label={label}
      tabIndex={0}
    >
      <div
        className={
          tableClassName ??
          (columns.length > 3 ? classes.wideTable : classes.compactTable)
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
              <DataTableRow key={row.id} id={row.anchor}>
                {columns.map((column) => (
                  <DataTableCell
                    key={column.key}
                    align={column.align}
                    width={column.width}
                    // row.highlight: a pale tint on the whole row (the review
                    // uses it for answers that differ from the census)
                    backgroundColor={
                      row.highlight ? colors.yellow050 : undefined
                    }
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
export function Loading({ label = "Loading" }) {
  return <CircularLoader aria-label={label} />;
}
export function MissingSchool() {
  const { loading, error, refetch } = useSchools();
  if (loading) {
    return (
      <Page>
        <Loading label="Loading schools" />
      </Page>
    );
  }
  if (error) {
    return (
      <Page>
        <BackLink />
        <NoticeBox error title="Could not load your schools">
          {explainProblem(error)}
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

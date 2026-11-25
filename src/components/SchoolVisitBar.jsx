import React, { useState } from "react";
import { useNavigate } from "react-router";
import {
  Button,
  IconCalendar16,
  IconCalendar24,
  IconCheckmark16,
  IconDelete16,
  IconWarning16,
  Tag,
} from "@dhis2/ui";
import { MoreActions } from "./SchoolVisit";
import { VisitDialog } from "./VisitDialogs";
import { usePlanner } from "../hooks/usePlanner";
import { daysFromToday, isTimePassed } from "../utils/plans";
import { RelativeTime } from "./RelativeTime";
import classes from "../App.module.css";

// "Friday, 27 November"
function longDate(date) {
  const day = new Date(date + "T12:00:00");
  return (
    day.toLocaleString("en-GB", { weekday: "long" }) +
    ", " +
    day.getDate() +
    " " +
    day.toLocaleString("en-GB", { month: "long" })
  );
}

// A card on the school page: the school's planned (or missed) visit with
// Reschedule and Remove, or a note that none is planned. A school has one
// visit at a time.
export function SchoolVisitBar({ schoolId }) {
  const navigate = useNavigate();
  const planner = usePlanner();
  const [dialog, setDialog] = useState(null);
  const school = planner.schools.find((item) => item.id === schoolId);
  if (!school || planner.plansError) return null;

  const visit = school.nextVisit ?? school.missedVisit;
  const missed = Boolean(school.missedVisit);
  const passed = !missed && isTimePassed(visit);

  if (!visit) {
    return (
      <div className={classes.visitCard}>
        <div className={classes.visitDate + " " + classes.visitDateEmpty}>
          <IconCalendar24 />
        </div>
        <div className={classes.visitText}>
          <span className={classes.visitSchool}>No planned visit</span>
          <span className={classes.muted}>
            There are no scheduled inspections for this school.
          </span>
        </div>
        {!school.closed && (
          <Button
            className={classes.nextVisitActions}
            icon={<IconCalendar16 />}
            onClick={() => navigate("/plan/new?school=" + school.id)}
          >
            Plan visit
          </Button>
        )}
      </div>
    );
  }

  const days = daysFromToday(visit.date, planner.today);
  const month = new Date(visit.date + "T12:00:00")
    .toLocaleString("en-GB", { month: "short" })
    .toUpperCase();
  const timing = missed
    ? (days === -1 ? "1 day" : -days + " days") + " overdue"
    : <RelativeTime value={visit.date} dateOnly time={visit.time} />;

  return (
    <>
      <div
        className={classes.visitCard}
        data-tone={missed ? "missed" : passed ? "passed" : "later"}
      >
        <div className={classes.visitDate} aria-hidden="true">
          <span>{month}</span>
          <strong>{Number(visit.date.slice(8))}</strong>
        </div>
        <div className={classes.visitText}>
          <span className={classes.visitLabel}>
            {missed ? (
              <Tag negative icon={<IconWarning16 />}>
                Missed
              </Tag>
            ) : passed ? (
              <span className={classes.warningTag}>
                <IconWarning16 /> Time passed
              </span>
            ) : (
              <Tag positive icon={<IconCheckmark16 />}>
                Planned
              </Tag>
            )}{" "}
            {timing}
          </span>
          <span className={classes.visitSchool}>
            {visit.type + " inspection"}
          </span>
          <span className={classes.muted}>
            {longDate(visit.date) +
              (days !== 0 && visit.time ? " · " + visit.time : "") +
              (visit.note ? " · " + visit.note : "")}
          </span>
        </div>
        <div className={classes.rowActions + " " + classes.nextVisitActions}>
          <Button
            icon={<IconCalendar16 />}
            onClick={() => setDialog({ kind: "reschedule", plan: visit })}
          >
            Reschedule
          </Button>
          <MoreActions
            primary={false}
            text="More"
            label={"More actions for " + school.name}
            items={[
              {
                label: "Remove visit",
                icon: <IconDelete16 />,
                destructive: true,
                onClick: () => setDialog({ kind: "remove", plan: visit }),
              },
            ]}
          />
        </div>
      </div>
      <VisitDialog
        dialog={dialog}
        school={school}
        today={planner.today}
        onClose={() => setDialog(null)}
      />
    </>
  );
}

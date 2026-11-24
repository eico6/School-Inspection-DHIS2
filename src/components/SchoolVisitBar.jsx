import React, { useState } from "react";
import { Link } from "react-router";
import {
  Button,
  ButtonStrip,
  IconCalendar16,
  IconCheckmark16,
  Tag,
} from "@dhis2/ui";
import { VisitDialog } from "./VisitDialogs";
import { usePlanner } from "../hooks/usePlanner";
import { describeWhen, displayWhen } from "../utils/plans";
import classes from "../App.module.css";

// One line on the school page: the school's planned (or missed) visit with
// Reschedule and Remove, or a note that none is planned. A school has one
// visit at a time.
export function SchoolVisitBar({ schoolId }) {
  const planner = usePlanner();
  const [dialog, setDialog] = useState(null);
  const school = planner.schools.find((item) => item.id === schoolId);
  if (!school || planner.plansError) return null;

  const visit = school.nextVisit ?? school.missedVisit;
  const missed = Boolean(school.missedVisit);
  const when = visit && describeWhen(visit.date, planner.today);

  return (
    <>
      <div
        className={classes.nextVisit + (missed ? " " + classes.nextMissed : "")}
      >
        {visit ? (
          <>
            {missed ? (
              <Tag negative>Missed visit</Tag>
            ) : (
              <Tag positive icon={<IconCheckmark16 />}>
                Planned
              </Tag>
            )}
            <span>{displayWhen(visit)}</span>
            <span className={classes.muted}>{visit.type}</span>
            <span className={missed ? classes.missed : classes.muted}>
              {missed ? "Missed " + when : when}
            </span>
            {visit.note && <span className={classes.muted}>{visit.note}</span>}
            <ButtonStrip className={classes.nextVisitActions}>
              <Button
                small
                icon={<IconCalendar16 />}
                onClick={() => setDialog({ kind: "reschedule", plan: visit })}
              >
                Reschedule
              </Button>
              <Button
                small
                destructive
                onClick={() => setDialog({ kind: "remove", plan: visit })}
              >
                Remove visit
              </Button>
            </ButtonStrip>
          </>
        ) : (
          <>
            <strong>No visit planned</strong>
            {!school.closed && (
              <Link
                className={classes.nextVisitActions}
                to={"/plan/new?school=" + school.id}
              >
                Plan visit
              </Link>
            )}
          </>
        )}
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

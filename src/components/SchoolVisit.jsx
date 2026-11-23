import React, { useRef, useState } from "react";
import {
  Button,
  FlyoutMenu,
  IconInfo16,
  IconMore24,
  Layer,
  MenuItem,
  NoticeBox,
  Popover,
  Popper,
  Tag,
} from "@dhis2/ui";
import { isClosed, reasonLabel } from "../utils/visitPlanning";
import { displayDate, isTimePassed } from "../utils/plans";
import classes from "../App.module.css";

export function ReasonTag({ reason }) {
  return (
    <Tag
      negative={reason === "missed"}
      neutral={reason === "followUp" || reason === "planned"}
      positive={reason === "upToDate"}
    >
      {reasonLabel(reason)}
    </Tag>
  );
}

// The priority badge of a school. Clicking it (or tapping it on a tablet)
// opens a popover with the reasons for the priority.
export function PriorityBadge({ level, reasons = [] }) {
  const [open, setOpen] = useState(false);
  const anchor = useRef(null);
  return (
    <>
      <button
        type="button"
        ref={anchor}
        className={`${classes.priorityBadge} ${classes.priorityButton}`}
        data-priority={level}
        aria-label={level + " priority. Show why"}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
      >
        {level}
        <IconInfo16 />
      </button>
      {open && (
        <Popover
          reference={anchor}
          placement="bottom-start"
          maxWidth={320}
          onClickOutside={() => setOpen(false)}
        >
          <div className={classes.priorityReasons}>
            <strong>Why {level.toLowerCase()} priority</strong>
            <ul>
              {reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </div>
        </Popover>
      )}
    </>
  );
}

export function RowActions({ children, className = "" }) {
  return <div className={`${classes.rowActions} ${className}`}>{children}</div>;
}

// A "…" button that opens a dropdown of actions:
// items = [{ label, icon, onClick, destructive }].
export function MoreActions({ label, items }) {
  const [open, setOpen] = useState(false);
  const anchor = useRef(null);
  if (items.length === 0) return null;
  return (
    <>
      <span ref={anchor}>
        <Button
          primary
          icon={<IconMore24 />}
          ariaLabel={label}
          title="More actions"
          onClick={() => setOpen(!open)}
        />
      </span>
      {open && (
        <Layer onBackdropClick={() => setOpen(false)}>
          <Popper reference={anchor} placement="bottom-end">
            <FlyoutMenu dense>
              {items.map((item) => (
                <MenuItem
                  key={item.label}
                  dense
                  icon={item.icon}
                  label={item.label}
                  destructive={item.destructive}
                  onClick={() => {
                    setOpen(false);
                    item.onClick();
                  }}
                />
              ))}
            </FlyoutMenu>
          </Popper>
        </Layer>
      )}
    </>
  );
}

export function TimePassedTag({ plan }) {
  if (!isTimePassed(plan)) return null;
  return (
    <span>
      <Tag negative>Time passed</Tag>
    </span>
  );
}

export function VisitReason({ need, children }) {
  return (
    <div className={classes.cellStack}>
      <span>
        <ReasonTag reason={need.reason} />
      </span>
      {need.detail}
      {need.note && <span className={classes.muted}>{need.note}</span>}
      {children}
    </div>
  );
}


export function SchoolLocation({ school }) {
  return (
    <span className={classes.location}>
      {school.location || "Area not recorded"}
    </span>
  );
}

export function SchoolWarnings({ school }) {
  return (
    <>
      {isClosed(school) && (
        <NoticeBox warning title="This school is registered as closed">
          DHIS2 lists this school as closed since {displayDate(school.closed)}.
          Check with the district education office before you visit.
        </NoticeBox>
      )}
      {!school.canInspect && (
        <NoticeBox
          warning
          title="Inspections cannot be saved for this school yet"
        >
          {school.name} has not been added to the School Inspection program in
          DHIS2. You can plan a visit, but ask your district education office to
          add the school before you inspect it.
        </NoticeBox>
      )}
    </>
  );
}

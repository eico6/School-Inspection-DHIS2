import React from "react";
import { IconLaunch16, NoticeBox, Tag } from "@dhis2/ui";
import { isClosed, reasonLabel } from "../utils/priority";
import { formatCoordinates, mapUrl } from "../utils/location";
import { displayDate, isTimePassed } from "../utils/plans";
import classes from "../App.module.css";
import styles from "./SchoolVisit.module.css";

// Small pieces shared by the pages of the visit planner.

export function ReasonTag({ reason }) {
  return (
    <Tag
      negative={reason === "missed"}
      neutral={reason === "followUp"}
      positive={reason === "upToDate"}
    >
      {reasonLabel(reason)}
    </Tag>
  );
}

// Red "Time passed" for a visit planned for today whose time has gone by.
// Nothing for any other visit.
export function TimePassedTag({ plan }) {
  if (!isTimePassed(plan)) return null;
  return (
    <span>
      <Tag negative>Time passed</Tag>
    </span>
  );
}

// Why a school should (or need not) be visited. need = see visitNeed().
export function VisitReason({ need }) {
  return (
    <div className={classes.cellStack}>
      <span>
        <ReasonTag reason={need.reason} />
      </span>
      {need.detail}
      {need.note && <span className={classes.muted}>{need.note}</span>}
    </div>
  );
}

// "Banjul, Region 1 · Show on map". Many schools have no map position.
export function SchoolLocation({ school, showCoordinates = false }) {
  const { coordinates } = school;
  return (
    <span className={styles.location}>
      {school.location || "Area not recorded"}
      {coordinates ? (
        <>
          {showCoordinates && (
            <span className={classes.muted}>
              {formatCoordinates(coordinates)}
            </span>
          )}
          <a
            className={styles.mapLink}
            href={mapUrl(coordinates)}
            target="_blank"
            rel="noreferrer"
            title="Opens OpenStreetMap in a new tab. Needs an internet connection."
          >
            Show on map
            <IconLaunch16 />
          </a>
        </>
      ) : (
        showCoordinates && (
          <span className={classes.muted}>No map position recorded</span>
        )
      )}
    </span>
  );
}

// What an inspector should know before planning a visit to this school.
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

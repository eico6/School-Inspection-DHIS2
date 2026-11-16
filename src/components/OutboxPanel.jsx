import React, { useState } from "react";
import {
  Button,
  ButtonStrip,
  Modal,
  ModalActions,
  ModalContent,
  ModalTitle,
  NoticeBox,
  Tag,
} from "@dhis2/ui";
import { Panel } from "./InspectionLayout";
import { useOutbox } from "../offline/OfflineProvider";
import { STATUS } from "../offline/outbox";
import { displayDate } from "../preview/PreviewContext";
import classes from "../App.module.css";

const time = (iso) =>
  new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });

// Inspections that are saved on this device but not yet in DHIS2. Shown only
// when there is something in the queue; sending itself needs no input.
export function OutboxPanel() {
  const { items, retry, discard } = useOutbox();
  const [deleting, setDeleting] = useState(null); // the item being deleted
  if (items.length === 0) return null;

  return (
    <>
      <Panel title={"Waiting to send (" + items.length + ")"}>
        <p className={classes.muted}>
          These inspections are saved on this device. They are sent
          automatically when DHIS2 can be reached.
        </p>
        <ul className={classes.recommendations}>
          {items.map((item) => (
            <li className={classes.staticRecommendation} key={item.id}>
              <span>
                <strong>{item.school.name}</strong> · {item.type} ·{" "}
                {displayDate(item.date)}
                {item.status === STATUS.FAILED && (
                  <>
                    <br />
                    <span className={classes.fieldError}>
                      Could not be sent: {item.lastError}
                    </span>
                  </>
                )}
                {item.status === STATUS.WAITING && item.lastError && (
                  <>
                    <br />
                    <span className={classes.muted}>
                      Last try {time(item.updatedAt)}: {item.lastError}
                    </span>
                  </>
                )}
              </span>
              <span className={classes.inline}>
                {item.status === STATUS.SENDING && <Tag neutral>Sending…</Tag>}
                {item.status === STATUS.WAITING && (
                  <Tag neutral>Waiting</Tag>
                )}
                {item.status === STATUS.FAILED && (
                  <>
                    <Button small onClick={() => retry(item.id)}>
                      Try again
                    </Button>
                    <Button small destructive onClick={() => setDeleting(item)}>
                      Delete
                    </Button>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
        {items.some((item) => item.status === STATUS.FAILED) && (
          <NoticeBox warning title="Some inspections were refused by DHIS2">
            Try again once the problem is fixed in DHIS2, or delete the
            inspection if it is not needed.
          </NoticeBox>
        )}
      </Panel>
      {deleting && (
        <Modal small position="middle" onClose={() => setDeleting(null)}>
          <ModalTitle>Delete this inspection?</ModalTitle>
          <ModalContent>
            <p>
              The {deleting.type} inspection of {deleting.school.name} on{" "}
              {displayDate(deleting.date)} has not reached DHIS2. If you delete
              it, the answers are gone and cannot be restored.
            </p>
          </ModalContent>
          <ModalActions>
            <ButtonStrip end>
              <Button onClick={() => setDeleting(null)}>No, keep it</Button>
              <Button
                destructive
                onClick={() => {
                  discard(deleting.id);
                  setDeleting(null);
                }}
              >
                Yes, delete
              </Button>
            </ButtonStrip>
          </ModalActions>
        </Modal>
      )}
    </>
  );
}

// "Last sent 14:05", for the planner page. Nothing until something was sent.
export function LastSent() {
  const { lastSentAt, items } = useOutbox();
  if (!lastSentAt || items.length > 0) return null;
  return (
    <p className={classes.muted}>
      Everything is sent. Last sent {time(lastSentAt)}.
    </p>
  );
}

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
import { RelativeTime } from "./RelativeTime";
import classes from "../App.module.css";

export function OutboxPanel() {
  const { items, retry, discard } = useOutbox();
  const [deleting, setDeleting] = useState(null); 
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
                      Last try <RelativeTime value={item.updatedAt} />: {item.lastError}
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
                    <Button
                      small
                      aria-label={"Try sending again: " + item.school.name}
                      onClick={() => retry(item.id)}
                    >
                      Try again
                    </Button>
                    <Button
                      small
                      aria-label={"Delete inspection of " + item.school.name}
                      onClick={() => setDeleting(item)}
                    >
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
              <Button onClick={() => setDeleting(null)}>Keep inspection</Button>
              <Button
                destructive
                onClick={() => {
                  discard(deleting.id);
                  setDeleting(null);
                }}
              >
                Delete inspection
              </Button>
            </ButtonStrip>
          </ModalActions>
        </Modal>
      )}
    </>
  );
}

export function LastSent() {
  const { lastSentAt, items } = useOutbox();
  if (!lastSentAt || items.length > 0) return null;
  return (
    <p className={classes.muted}>
      Everything is sent. Last sent <RelativeTime value={lastSentAt} />.
    </p>
  );
}

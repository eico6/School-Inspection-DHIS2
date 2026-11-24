import React, { useState } from "react";
import { useNavigate } from "react-router";
import {
  Button,
  ButtonStrip,
  IconArrowRight24,
  IconDelete24,
  IconFileDocument24,
  Modal,
  ModalActions,
  ModalContent,
  ModalTitle,
} from "@dhis2/ui";
import { usePreview } from "../preview/PreviewContext";
import { RelativeTime } from "./RelativeTime";
import classes from "../App.module.css";

// The one saved draft on this device, with Continue and Discard. `note`
// replaces the default line, for the page that stops a second inspection.
export function DraftInProgress({ note }) {
  const navigate = useNavigate();
  const { saved, discardSaved } = usePreview();
  const [confirming, setConfirming] = useState(false);
  if (!saved) return null;
  return (
    <>
      <div className={classes.visitCard}>
        <div className={classes.visitDate + " " + classes.visitDateEmpty}>
          <IconFileDocument24 />
        </div>
        <div className={classes.visitText}>
          <span className={classes.visitLabel}>Inspection in progress</span>
          <span className={classes.visitSchool}>{saved.schoolName}</span>
          <span className={classes.muted}>
            {note ?? <>Draft saved <RelativeTime value={saved.savedAt} /></>}
          </span>
        </div>
        <div className={classes.rowActions + " " + classes.nextVisitActions}>
          <Button
            primary
            icon={<IconArrowRight24 />}
            onClick={() =>
              navigate("/schools/" + saved.schoolId + "/inspect/form")
            }
          >
            Continue
          </Button>
          <Button
            destructive
            icon={<IconDelete24 />}
            onClick={() => setConfirming(true)}
          >
            Discard
          </Button>
        </div>
      </div>
      {confirming && (
        <Modal small position="middle" onClose={() => setConfirming(false)}>
          <ModalTitle>Discard this draft?</ModalTitle>
          <ModalContent>
            <p>
              The answers and recommendations saved for {saved.schoolName} will
              be deleted from this device. This cannot be undone.
            </p>
          </ModalContent>
          <ModalActions>
            <ButtonStrip end>
              <Button onClick={() => setConfirming(false)}>Keep draft</Button>
              <Button
                destructive
                onClick={() => {
                  discardSaved();
                  setConfirming(false);
                }}
              >
                Discard draft
              </Button>
            </ButtonStrip>
          </ModalActions>
        </Modal>
      )}
    </>
  );
}

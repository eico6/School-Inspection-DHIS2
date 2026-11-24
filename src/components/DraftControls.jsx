import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { useAlert } from "@dhis2/app-runtime";
import {
  Button,
  ButtonStrip,
  Modal,
  ModalActions,
  ModalContent,
  ModalTitle,
} from "@dhis2/ui";
import { usePreview } from "../preview/PreviewContext";
import classes from "../App.module.css";

const timeOf = (iso) =>
  new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });

// Save draft and Close for the steps of an inspection, with "Saved 14:05" or
// "Not saved yet". Closing with unsaved changes asks first. A reload or a
// closed tab with unsaved changes gets the browser's own warning.
export function DraftControls({ school }) {
  const navigate = useNavigate();
  const { saved, saveDraft, isUnsaved } = usePreview();
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  const unsaved = isUnsaved(school.id);
  const { show: showSaved } = useAlert(({ message }) => message, {
    success: true,
    duration: 3000,
  });
  const { show: showFailed } = useAlert(({ message }) => message, {
    critical: true,
  });

  useEffect(() => {
    if (!unsaved) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  async function save() {
    setSaving(true);
    try {
      await saveDraft(school);
      showSaved({ message: "Draft saved" });
      return true;
    } catch {
      showFailed({
        message: "The draft could not be saved on this device. Try again.",
      });
      return false;
    } finally {
      setSaving(false);
    }
  }

  const close = () => (unsaved ? setAsking(true) : navigate("/"));
  const status = unsaved
    ? "Not saved yet"
    : saved?.schoolId === school.id
      ? "Draft saved " + timeOf(saved.savedAt)
      : "";

  return (
    <>
      {status && (
        <span className={classes.muted} role="status">
          {status}
        </span>
      )}
      <Button disabled={saving || !unsaved} loading={saving} onClick={save}>
        Save draft
      </Button>
      <Button disabled={saving} onClick={close}>
        Close
      </Button>
      {asking && (
        <Modal small position="middle" onClose={() => setAsking(false)}>
          <ModalTitle>Leave this inspection?</ModalTitle>
          <ModalContent>
            <p>
              You have changes that are not saved. Save a draft to continue
              later, or leave and lose them.
            </p>
          </ModalContent>
          <ModalActions>
            <ButtonStrip end>
              <Button onClick={() => setAsking(false)}>Stay</Button>
              <Button destructive onClick={() => navigate("/")}>
                Leave without saving
              </Button>
              <Button
                primary
                loading={saving}
                onClick={async () => (await save()) && navigate("/")}
              >
                Save draft and leave
              </Button>
            </ButtonStrip>
          </ModalActions>
        </Modal>
      )}
    </>
  );
}

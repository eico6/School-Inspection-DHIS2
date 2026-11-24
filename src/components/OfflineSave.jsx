import React from "react";
import { Button, IconDownload16 } from "@dhis2/ui";
import { useOfflinePreload } from "../offline/OfflinePreload";
import classes from "../App.module.css";

const timeOf = (iso) =>
  new Date(iso).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });

// "Save for offline use": saves every school's earlier inspections on this
// device, so the reports can be read without a connection.
export function OfflineSave() {
  const { status, done, total, failed, finishedAt, run, canRun } =
    useOfflinePreload();
  const running = status === "running";
  let message = "Earlier reports are saved on this device when you open them.";
  if (running) message = "Saving reports… " + done + " of " + total + " schools";
  if (status === "done") {
    message =
      failed > 0
        ? "Some reports could not be saved. Try again when you are online."
        : "All reports saved for offline use at " + timeOf(finishedAt) + ".";
  }
  return (
    <div className={classes.inline}>
      <Button
        small
        icon={<IconDownload16 />}
        loading={running}
        disabled={!canRun || running}
        title={canRun ? undefined : "Needs a connection to DHIS2"}
        onClick={() => run()}
      >
        Save for offline use
      </Button>
      <span className={classes.muted} role="status">
        {message}
      </span>
    </div>
  );
}

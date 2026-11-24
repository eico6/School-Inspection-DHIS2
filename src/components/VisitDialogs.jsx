import React, { useState } from "react";
import { useAlert } from "@dhis2/app-runtime";
import {
  Button,
  ButtonStrip,
  InputField,
  Modal,
  ModalActions,
  ModalContent,
  ModalTitle,
  NoticeBox,
  TextAreaField,
} from "@dhis2/ui";
import { usePlanner } from "../hooks/usePlanner";
import { usePlans } from "../hooks/PlansProvider";
import { VisitClash } from "./SchoolVisit";
import { useSaving } from "../hooks/useSaving";
import { clashingVisits, displayDate, explainProblem } from "../utils/plans";
import classes from "../App.module.css";


function NotSaved({ problem }) {
  if (!problem) return null;
  return (
    <NoticeBox error title="The change was not saved">
      {explainProblem(problem)}
    </NoticeBox>
  );
}


function RescheduleModal({ plan, school, today, onSave, onClose }) {
  const [date, setDate] = useState(plan.date < today ? today : plan.date);
  const [time, setTime] = useState(plan.time ?? "");
  const { saving, problem, run } = useSaving();
  const invalid = !date || date < today;
  const { schools, plans } = usePlanner();
  const clash = clashingVisits(plans, { schoolId: school.id, date, time });
  return (
    <Modal small onClose={saving ? undefined : onClose}>
      <ModalTitle>Reschedule visit</ModalTitle>
      <ModalContent>
        <div className={classes.stack}>
          <p className={classes.muted}>{school.name}</p>
          <VisitClash clash={clash} schools={schools} date={date} />
          <InputField
            label="New date"
            name="reschedule-date"
            type="date"
            min={today}
            value={date}
            error={invalid}
            validationText={invalid ? "Choose today or a later date" : ""}
            onChange={({ value }) => setDate(value)}
          />
          <InputField
            label="Time (optional)"
            name="reschedule-time"
            type="time"
            value={time}
            onChange={({ value }) => setTime(value)}
          />
          <NotSaved problem={problem} />
        </div>
      </ModalContent>
      <ModalActions>
        <ButtonStrip end>
          <Button disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          <Button
            primary
            loading={saving}
            disabled={invalid}
            onClick={() => !saving && run(() => onSave({ date, time }))}
          >
            Save new date
          </Button>
        </ButtonStrip>
      </ModalActions>
    </Modal>
  );
}

function RemoveModal({ plan, school, onRemove, onClose }) {
  const [reason, setReason] = useState("");
  const { saving, problem, run } = useSaving();
  return (
    <Modal small onClose={saving ? undefined : onClose}>
      <ModalTitle>Remove visit</ModalTitle>
      <ModalContent>
        <div className={classes.stack}>
          <p>
            Remove the planned visit to {school.name} on{" "}
            {displayDate(plan.date)}?
          </p>
          <TextAreaField
            label="Reason"
            name="remove-reason"
            required
            value={reason}
            helpText="Say why the visit will not happen."
            onChange={({ value }) => setReason(value)}
          />
          <NotSaved problem={problem} />
        </div>
      </ModalContent>
      <ModalActions>
        <ButtonStrip end>
          <Button disabled={saving} onClick={onClose}>
            Keep visit
          </Button>
          <Button
            destructive
            loading={saving}
            disabled={!reason.trim()}
            onClick={() => !saving && run(() => onRemove(reason.trim()))}
          >
            Remove visit
          </Button>
        </ButtonStrip>
      </ModalActions>
    </Modal>
  );
}

export function VisitDialog({ dialog, school, today, onClose, onDone }) {
  const { reschedule, cancel } = usePlans();
  const { show: showSaved } = useAlert(({ message }) => message, {
    success: true,
    duration: 4000,
  });
  if (!dialog || !school) return null;
  const { kind, plan } = dialog;
  const finish = (message) => {
    onClose();
    onDone?.(kind);
    showSaved({ message });
  };
  if (kind === "reschedule") {
    return (
      <RescheduleModal
        plan={plan}
        school={school}
        today={today}
        onClose={onClose}
        onSave={async (next) => {
          await reschedule(plan.id, next);
          finish(`Visit to ${school.name} moved to ${displayDate(next.date)}`);
        }}
      />
    );
  }
  return (
    <RemoveModal
      plan={plan}
      school={school}
      onClose={onClose}
      onRemove={async (reason) => {
        await cancel(plan.id, reason);
        finish(`Visit to ${school.name} removed from the plan`);
      }}
    />
  );
}

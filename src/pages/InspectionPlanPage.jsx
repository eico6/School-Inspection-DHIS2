import React, { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  Button,
  ButtonStrip,
  CircularLoader,
  IconAdd16,
  InputField,
  Modal,
  ModalActions,
  ModalContent,
  ModalTitle,
  NoticeBox,
  TextAreaField,
} from "@dhis2/ui";
import {
  Page,
  Heading,
  PreviewTable,
  TypeTag,
} from "../components/InspectionLayout";
import { useSchools } from "../hooks/SchoolsProvider";
import { usePlans } from "../hooks/PlansProvider";
import { displayDate } from "../preview/PreviewContext";
import { describeWhen, groupPlans, toDateString } from "../utils/plans";
import classes from "../App.module.css";
import styles from "./InspectionPlanPage.module.css";
import { PlannerTabs } from "../components/PriorityUi";
const TABS = [
  { id: "upcoming", label: "Upcoming" },
  { id: "missed", label: "Missed" },
  { id: "completed", label: "Completed" },
];

const EMPTY = {
  upcoming: "No visits are planned. Planned visits will be listed here.",
  missed: "No missed visits.",
  completed: "No completed visits yet.",
};

function RescheduleModal({ plan, school, onSave, onClose }) {
  const today = toDateString();
  const [date, setDate] = useState(plan.date < today ? today : plan.date);
  const [time, setTime] = useState(plan.time ?? "");
  const invalid = !date || date < today;
  return (
    <Modal small onClose={onClose}>
      <ModalTitle>Reschedule visit</ModalTitle>
      <ModalContent>
        <p className={classes.muted}>{school.name}</p>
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
      </ModalContent>
      <ModalActions>
        <ButtonStrip end>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            primary
            disabled={invalid}
            onClick={() => onSave({ date, time })}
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
  return (
    <Modal small onClose={onClose}>
      <ModalTitle>Remove visit</ModalTitle>
      <ModalContent>
        <p>
          Remove the planned visit to {school.name} on {displayDate(plan.date)}?
        </p>
        <TextAreaField
          label="Reason"
          name="remove-reason"
          required
          value={reason}
          helpText="Say why the visit will not happen."
          onChange={({ value }) => setReason(value)}
        />
      </ModalContent>
      <ModalActions>
        <ButtonStrip end>
          <Button onClick={onClose}>Keep visit</Button>
          <Button
            destructive
            disabled={!reason.trim()}
            onClick={() => onRemove(reason.trim())}
          >
            Remove visit
          </Button>
        </ButtonStrip>
      </ModalActions>
    </Modal>
  );
}

export function InspectionPlanPage() {
  const navigate = useNavigate();
  const added = useLocation().state;
  const { schools, loading, error, refetch } = useSchools();
  const { plans, reschedule, cancel } = usePlans();
  const [tab, setTab] = useState("upcoming");
  const [dialog, setDialog] = useState(null); // { kind, plan }

  const today = toDateString();
  const groups = groupPlans(plans, today);
  const schoolById = new Map(schools.map((school) => [school.id, school]));
  // A plan for a school that is no longer assigned cannot be shown.
  const visible = groups[tab].filter((plan) => schoolById.has(plan.schoolId));
  const dialogSchool = dialog && schoolById.get(dialog.plan.schoolId);

  const columns = [
    { key: "school", label: "School" },
    {
      key: "when",
      label: tab === "completed" ? "Visited" : "Visit",
      width: "190px",
    },
    { key: "type", label: "Type", width: "140px" },
    { key: "note", label: "Note" },
    { key: "action", label: "Action", width: "290px", align: "right" },
  ];

    const actionsFor = (plan) => {
    if (tab === "completed") {
      return (
        <Button small onClick={() => navigate("/schools/" + plan.schoolId)}>
          View school log
        </Button>
      );
    }
    return (
      <div className={styles.rowActions}>
        {tab === "upcoming" && (
          <Button
            small
            primary
            className={styles.startButton}
            onClick={() => navigate("/schools/" + plan.schoolId + "/inspect")}
          >
            <span className={styles.startLabel}>
              Begin
            </span>
          </Button>
        )}
        <Button small onClick={() => setDialog({ kind: "reschedule", plan })}>
          Reschedule
        </Button>
        <Button small onClick={() => setDialog({ kind: "remove", plan })}>
          Remove
        </Button>
      </div>
    );
  };

  return (
    <Page>
      <Heading
        title="Inspection plan"
        subtitle={
          loading
            ? "Loading…"
            : `${groups.upcoming.length} upcoming · ${groups.missed.length} missed · ${groups.completed.length} completed`
        }
      >
        <Button
          primary
          icon={<IconAdd16 />}
          onClick={() => navigate("/plan/new")}
        >
          Plan visit
        </Button>
      </Heading>
       <PlannerTabs />
      <aside className={classes.developerNotice} role="note">
        <h2>Plan preview</h2>
        <p>
          Visits you plan stay in this browser tab only. Saving plans to DHIS2
          will be connected later.
        </p>
      </aside>
      {added?.added && (
        <NoticeBox title="Visit planned">
          {added.added} on {displayDate(added.date)} is now in your upcoming
          visits.
        </NoticeBox>
      )}
      {loading && <CircularLoader />}
      {error && (
        <NoticeBox error title="Could not load your schools">
          {error.message}
          <div>
            <Button small onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        </NoticeBox>
      )}
      {!loading && !error && (
        <>
          <ButtonStrip>
            {TABS.map((item) => (
              <Button
                key={item.id}
                small
                primary={tab === item.id}
                aria-pressed={tab === item.id}
                onClick={() => setTab(item.id)}
              >
                {item.label} ({groups[item.id].length})
              </Button>
            ))}
          </ButtonStrip>
          {tab === "missed" && visible.length > 0 && (
            <NoticeBox warning title="These visits did not happen">
              Reschedule them or remove them with a reason. Schools with missed
              visits move up the list of schools to visit.
            </NoticeBox>
          )}
          {visible.length ? (
            <PreviewTable
              label={TABS.find((item) => item.id === tab).label + " visits"}
              columns={columns}
              rows={visible.map((plan) => {
                const school = schoolById.get(plan.schoolId);
                return {
                  id: plan.id,
                  school: (
                    <div className={classes.cellStack}>
                      <Link to={"/schools/" + school.id}>{school.name}</Link>
                      <span className={classes.muted}>{school.path}</span>
                    </div>
                  ),
                  when: (
                    <div className={classes.cellStack}>
                      {displayDate(plan.date) +
                        (plan.time ? " · " + plan.time : "")}
                      <span className={classes.muted}>
                        {tab === "missed"
                          ? "Missed " + describeWhen(plan.date, today)
                          : describeWhen(plan.date, today)}
                      </span>
                    </div>
                  ),
                  type: <TypeTag type={plan.type} />,
                  note: plan.note || "—",
                  action: actionsFor(plan),
                };
              })}
            />
          ) : (
            <NoticeBox title={"No " + tab + " visits"}>{EMPTY[tab]}</NoticeBox>
          )}
        </>
      )}
      {dialog?.kind === "reschedule" && dialogSchool && (
        <RescheduleModal
          plan={dialog.plan}
          school={dialogSchool}
          onClose={() => setDialog(null)}
          onSave={(next) => {
            reschedule(dialog.plan.id, next);
            setDialog(null);
            setTab("upcoming");
          }}
        />
      )}
      {dialog?.kind === "remove" && dialogSchool && (
        <RemoveModal
          plan={dialog.plan}
          school={dialogSchool}
          onClose={() => setDialog(null)}
          onRemove={(reason) => {
            cancel(dialog.plan.id, reason);
            setDialog(null);
          }}
        />
      )}
    </Page>
  );
}
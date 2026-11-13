import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAlert } from "@dhis2/app-runtime";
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
  Tab,
  TabBar,
  TextAreaField,
} from "@dhis2/ui";
import {
  Page,
  Heading,
  PreviewTable,
  TypeTag,
} from "../components/InspectionLayout";
import { SchoolLocation } from "../components/SchoolVisit";
import { usePlanner } from "../hooks/usePlanner";
import { usePlans } from "../hooks/PlansProvider";
import { useSaving } from "../hooks/useSaving";
import { usePreview } from "../preview/PreviewContext";
import {
  describeWhen,
  displayDate,
  displayWhen,
  explainProblem,
  groupPlans,
} from "../utils/plans";
import classes from "../App.module.css";
import styles from "./InspectionPlanPage.module.css";

const TABS = [
  { id: "upcoming", label: "Upcoming" },
  { id: "missed", label: "Missed" },
  { id: "completed", label: "Completed" },
];

const EMPTY = {
  upcoming:
    "No visits are planned. Choose Plan visit to add the first one, or pick a school in Assigned schools.",
  missed: "No missed visits.",
  completed: "No completed visits yet.",
};

function NotSaved({ problem }) {
  if (!problem) return null;
  return (
    <NoticeBox error title="The change was not saved">
      {explainProblem(problem)}
    </NoticeBox>
  );
}

// onSave and onRemove return a promise: the dialog stays open, with the reason,
// when DHIS2 could not save the change.
function RescheduleModal({ plan, school, today, onSave, onClose }) {
  const [date, setDate] = useState(plan.date < today ? today : plan.date);
  const [time, setTime] = useState(plan.time ?? "");
  const { saving, problem, run } = useSaving();
  const invalid = !date || date < today;
  return (
    <Modal small onClose={saving ? undefined : onClose}>
      <ModalTitle>Reschedule visit</ModalTitle>
      <ModalContent>
        <div className={classes.stack}>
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

export function InspectionPlanPage() {
  const navigate = useNavigate();
  const location = useLocation();
  // Set by the Plan visit form. Kept for this visit to the page only: without
  // the clean-up below "Visit planned" would come back on every reload.
  const [added] = useState(location.state);
  useEffect(() => {
    if (location.state) navigate(location.pathname, { replace: true });
  }, [location, navigate]);
  const planner = usePlanner();
  const { schools, plans, today, loading, error, refetch } = planner;
  const { reschedule, cancel } = usePlans();
  const preview = usePreview();
  const { show: showSaved } = useAlert(({ message }) => message, {
    success: true,
    duration: 4000,
  });
  const [tab, setTab] = useState("upcoming");
  const [dialog, setDialog] = useState(null); // { kind, plan }

  // `plans` only has visits to schools that are assigned to the inspector.
  const schoolById = new Map(schools.map((school) => [school.id, school]));
  const groups = groupPlans(plans, today);
  const visible = groups[tab];
  const dialogSchool = dialog && schoolById.get(dialog.plan.schoolId);

  const columns = [
    { key: "school", label: "School and location" },
    {
      key: "when",
      label: tab === "completed" ? "Visited" : "Date and time",
      width: "190px",
    },
    { key: "type", label: "Type", width: "120px" },
    { key: "note", label: "Note", width: "190px" },
    { key: "action", label: "Action", width: "290px", align: "right" },
  ];

  function startInspection(plan) {
    // The inspection starts with the type that was planned.
    preview.updateDraft(schoolById.get(plan.schoolId), { type: plan.type });
    navigate("/schools/" + plan.schoolId + "/inspect");
  }

  const whenFor = (plan) => {
    if (tab === "completed") {
      const visited = plan.visited ?? plan.date;
      return (
        <div className={classes.cellStack}>
          {displayDate(visited)}
          <span className={classes.muted}>
            {visited === plan.date
              ? describeWhen(visited, today)
              : "Planned for " + displayDate(plan.date)}
          </span>
        </div>
      );
    }
    return (
      <div className={classes.cellStack}>
        {displayWhen(plan)}
        <span className={classes.muted}>
          {tab === "missed"
            ? "Missed " + describeWhen(plan.date, today)
            : describeWhen(plan.date, today)}
        </span>
      </div>
    );
  };

  const actionsFor = (plan) => {
    if (tab === "completed") {
      const base = "/schools/" + plan.schoolId;
      return plan.eventId ? (
        <Button
          small
          onClick={() => navigate(base + "/report?event=" + plan.eventId)}
        >
          View report
        </Button>
      ) : (
        <Button small onClick={() => navigate(base)}>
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
            onClick={() => startInspection(plan)}
          >
            <span className={styles.startLabel}>
              Start <br />
              inspection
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

  const ready = !loading && !error && !planner.plansError;

  return (
    <Page>
      <Heading
        title="Inspection plan"
        subtitle={
          ready
            ? `${groups.upcoming.length} upcoming · ${groups.missed.length} missed · ${groups.completed.length} completed`
            : loading
              ? "Loading…"
              : "Could not be loaded"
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
      {added?.added && (
        <NoticeBox valid title="Visit planned">
          {added.added} on {displayDate(added.date)} is saved in your upcoming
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
      {!loading && !error && planner.plansError && (
        <NoticeBox error title="Could not load your inspection plan">
          {explainProblem(planner.plansError)}
          <div>
            <Button small onClick={() => planner.reloadPlans()}>
              Try again
            </Button>
          </div>
        </NoticeBox>
      )}
      {ready && (
        <>
          <TabBar>
            {TABS.map((item) => (
              <Tab
                key={item.id}
                selected={tab === item.id}
                onClick={() => setTab(item.id)}
              >
                {item.label} ({groups[item.id].length})
              </Tab>
            ))}
          </TabBar>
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
                      <SchoolLocation school={school} />
                    </div>
                  ),
                  when: whenFor(plan),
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
          today={today}
          onClose={() => setDialog(null)}
          onSave={async (next) => {
            await reschedule(dialog.plan.id, next);
            setDialog(null);
            setTab("upcoming");
            showSaved({
              message: `Visit to ${dialogSchool.name} moved to ${displayDate(next.date)}`,
            });
          }}
        />
      )}
      {dialog?.kind === "remove" && dialogSchool && (
        <RemoveModal
          plan={dialog.plan}
          school={dialogSchool}
          onClose={() => setDialog(null)}
          onRemove={async (reason) => {
            await cancel(dialog.plan.id, reason);
            setDialog(null);
            showSaved({
              message: `Visit to ${dialogSchool.name} removed from the plan`,
            });
          }}
        />
      )}
    </Page>
  );
}

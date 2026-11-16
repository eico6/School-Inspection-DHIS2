import React, { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import {
  Button,
  CircularLoader,
  IconAdd16,
  NoticeBox,
  Tab,
  TabBar,
} from "@dhis2/ui";
import {
  Page,
  Heading,
  PreviewTable,
  TypeTag,
} from "../components/InspectionLayout";
import { SchoolLocation, TimePassedTag } from "../components/SchoolVisit";
import { VisitDialog } from "../components/VisitDialogs";
import { usePlanner } from "../hooks/usePlanner";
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
  const preview = usePreview();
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
        {tab === "upcoming" && <TimePassedTag plan={plan} />}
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
      <VisitDialog
        dialog={dialog}
        school={dialogSchool}
        today={today}
        onClose={() => setDialog(null)}
        onDone={(kind) => kind === "reschedule" && setTab("upcoming")}
      />
    </Page>
  );
}

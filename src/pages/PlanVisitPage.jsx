import React, { useState } from "react";
import { useAlert } from "@dhis2/app-runtime";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import {
  Button,
  CircularLoader,
  InputField,
  NoticeBox,
  Radio,
  SingleSelectField,
  SingleSelectOption,
  Tag,
  TextAreaField,
} from "@dhis2/ui";
import {
  Page,
  Heading,
  Panel,
  BackLink,
  Actions,
} from "../components/InspectionLayout";
import {
  ReasonTag,
  SchoolWarnings,
  VisitClash,
} from "../components/SchoolVisit";
import { usePlanner } from "../hooks/usePlanner";
import { usePlans } from "../hooks/PlansProvider";
import { useSaving } from "../hooks/useSaving";
import { typeOptions } from "../utils/form";
import { followUpDeadline, suggestNextType } from "../utils/inspection";
import {
  addDays,
  displayDate,
  clashingVisits,
  explainProblem,
} from "../utils/plans";
import classes from "../App.module.css";

const TYPES = typeOptions.map((option) => option.label);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// A follow-up needs an earlier inspection of the school, at most six months
// before the visit. Otherwise only Routine can be chosen.
function canFollowUpOn(school, date) {
  return (
    Boolean(school?.lastIso) &&
    date >= school.lastIso.slice(0, 10) &&
    date <= followUpDeadline(school.lastIso)
  );
}

function typeAdvice(school, date) {
  if (!school) {
    return {
      title: "Select a school first",
      text: "Choose a school to see which type is suggested.",
    };
  }
  if (!school.lastIso) {
    return {
      title: "No previous inspection",
      text: `${school.name} has not been inspected yet, so only a routine inspection can be planned.`,
    };
  }
  const deadline = displayDate(followUpDeadline(school.lastIso));
  const last = `${school.name} was last inspected on ${school.date}.`;
  if (canFollowUpOn(school, date)) {
    const open = school.points.length + school.openRecommendations > 0;
    return {
      title: "Inspected less than 6 months before this visit",
      text: open
        ? `${last} A follow-up is possible until ${deadline}. Follow-up is suggested, because the last inspection left points to follow up. You can change it.`
        : `${last} A follow-up is possible until ${deadline}, but the last inspection left nothing to follow up, so Routine is suggested. You can change it.`,
    };
  }
  return {
    title: "More than 6 months since the last inspection",
    text: `${last} A follow-up was possible until ${deadline}, so only a routine inspection can be planned. Choose an earlier date to plan a follow-up.`,
  };
}

export function PlanVisitPage() {
  const [params] = useSearchParams();
  const { loading, error, refetch } = usePlanner();

  if (loading) {
    return (
      <Page size="narrow">
        <CircularLoader aria-label="Loading" />
      </Page>
    );
  }
  if (error) {
    return (
      <Page size="narrow">
        <BackLink />
        <NoticeBox error title="Could not load your schools">
          {explainProblem(error)}
          <div>
            <Button small onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        </NoticeBox>
      </Page>
    );
  }
  // ?school=<id> fills in the school, for "Plan visit" on a school. The key
  const schoolId = params.get("school") ?? "";
  return <PlanVisitForm key={schoolId} linkedSchoolId={schoolId} />;
}

function PlanVisitForm({ linkedSchoolId }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { schools, plans, today } = usePlanner();
  const { addPlan } = usePlans();
  const { saving, problem, run } = useSaving();
  const { show: showSaved } = useAlert(({ message }) => message, {
    success: true,
    duration: 4000,
  });

  const [schoolId, setSchoolId] = useState(linkedSchoolId);
  const [date, setDate] = useState(addDays(1));
  const [time, setTime] = useState("");
  const [chosenType, setChosenType] = useState(null); // null = use the suggestion
  const [note, setNote] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const school = schools.find((item) => item.id === schoolId);
  const validDate = DATE.test(date);
  const on = validDate ? date : today;
  const canFollowUp = canFollowUpOn(school, on);
  const somethingToFollowUp =
    Boolean(school) && school.points.length + school.openRecommendations > 0;
  const suggested = suggestNextType(school?.lastIso, on, somethingToFollowUp);
  const type = canFollowUp ? (chosenType ?? suggested) : "Routine";
  const advice = typeAdvice(school, on);
  const choices = TYPES.filter(
    (choice) => choice !== "Follow-up" || canFollowUp,
  );

  const errors = {
    school: school ? "" : "Select a school",
    date: !validDate
      ? "Choose a date"
      : date < today
        ? "Choose today or a later date"
        : "",
  };
  // One visit per school: reschedule or remove the visit it has instead.
  const existing = plans.find(
    (plan) =>
      plan.schoolId === schoolId &&
      (plan.state === "upcoming" || plan.state === "missed"),
  );
  const invalid = Boolean(errors.school || errors.date || existing);

  const clash = clashingVisits(plans, {
    schoolId,
    date: validDate ? date : "",
    time,
  });

  const cancel = () =>
    location.key === "default" ? navigate("/") : navigate(-1);
  const returnTo = location.state?.returnTo ?? "/";

  async function save() {
    setSubmitted(true);
    if (invalid || saving) return;
    const saved = await run(() =>
      addPlan({
        schoolId,
        date,
        time,
        type,
        note: note.trim(),
        lastInspectionAt: school.lastIso,
        knownInspectionIds: school.inspections.map((item) => item.id),
      }),
    );
    if (saved) {
      showSaved({
        message: `Visit to ${school.name} planned for ${displayDate(date)}`,
      });
      navigate(returnTo);
    }
  }

  return (
    <Page size="narrow">
      <BackLink />
      <Heading
        title="Plan visit"
        subtitle="Choose the school, the date and time, and the type of inspection"
      />
      <Panel title="School">
        <SingleSelectField
          label="School"
          selected={school ? schoolId : ""}
          onChange={({ selected }) => {
            setSchoolId(selected);
            setChosenType(null);
          }}
          placeholder="Select a school"
          filterable
          required
          error={submitted && Boolean(errors.school)}
          validationText={submitted ? errors.school : ""}
        >
          {schools.map((item) => (
            <SingleSelectOption
              key={item.id}
              value={item.id}
              label={item.name}
            />
          ))}
        </SingleSelectField>
        {school && (
          <>
            <dl className={classes.summaryList}>
              <div>
                <dt>Last inspection</dt>
                <dd>
                  {school.date
                    ? [school.date, school.ago, school.type]
                        .filter(Boolean)
                        .join(" · ")
                    : "Never inspected"}
                </dd>
              </div>
              <div>
                <dt>Why visit</dt>
                <dd className={classes.inline}>
                  <ReasonTag reason={school.need.reason} />
                  {[school.need.detail, school.need.note]
                    .filter(Boolean)
                    .join(". ")}
                </dd>
              </div>
            </dl>
            <SchoolWarnings school={school} />
            {existing && (
              <NoticeBox
                error
                title={
                  existing.state === "missed"
                    ? "This school has a missed visit"
                    : "This school already has a planned visit"
                }
              >
                {school.name} was planned for {displayDate(existing.date)}. A
                school has one visit at a time: reschedule or remove it on the
                school's page or on the dashboard, then plan a new one.
              </NoticeBox>
            )}
          </>
        )}
      </Panel>
      <Panel title="Date and time">
        <VisitClash clash={clash} schools={schools} date={date} />
        <div className={classes.twoColumns}>
          <InputField
            label="Date"
            name="visit-date"
            type="date"
            min={today}
            required
            value={date}
            error={Boolean(errors.date) && (submitted || date !== "")}
            validationText={errors.date}
            onChange={({ value }) => setDate(value)}
          />
          <InputField
            label="Time (optional)"
            name="visit-time"
            type="time"
            value={time}
            helpText="When you expect to arrive at the school"
            onChange={({ value }) => setTime(value)}
          />
        </div>
      </Panel>
      <Panel title="Inspection type">
        <NoticeBox warning={advice.warning} title={advice.title}>
          {advice.text}
        </NoticeBox>
        <fieldset className={classes.typeChoices} disabled={!school}>
          <legend>Type</legend>
          {choices.map((choice) => (
            <div
              key={choice}
              className={
                classes.typeChoice +
                (type === choice && school ? " " + classes.selectedChoice : "")
              }
              // The whole box selects the type, not only the radio button.
              onClick={() => school && setChosenType(choice)}
            >
              <Radio
                name="visit-type"
                value={choice}
                checked={Boolean(school) && type === choice}
                disabled={!school}
                onChange={() => setChosenType(choice)}
                label={
                  <span className={classes.choiceLabel}>
                    {choice}
                    {school && suggested === choice && (
                      <Tag neutral>Suggested</Tag>
                    )}
                  </span>
                }
              />
              <p>
                {choice === "Follow-up"
                  ? "Check the progress on the points and recommendations from the last inspection."
                  : "Standard inspection of administration, infrastructure and resources."}
              </p>
            </div>
          ))}
        </fieldset>
      </Panel>
      <Panel title="Note">
        <TextAreaField
          label="Note (optional)"
          name="visit-note"
          value={note}
          helpText="For example: why this visit, or who to meet."
          onChange={({ value }) => setNote(value)}
        />
      </Panel>
      {problem && (
        <NoticeBox error title="The visit was not saved">
          {explainProblem(problem)}
        </NoticeBox>
      )}
      <Actions>
        <Button disabled={saving} onClick={cancel}>
          Cancel
        </Button>
        <Button
          primary
          loading={saving}
          disabled={Boolean(existing)}
          onClick={save}
        >
          Save visit
        </Button>
      </Actions>
    </Page>
  );
}

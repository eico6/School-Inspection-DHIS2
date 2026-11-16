import React, { useState } from "react";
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
  SchoolLocation,
  SchoolWarnings,
} from "../components/SchoolVisit";
import { usePlanner } from "../hooks/usePlanner";
import { usePlans } from "../hooks/PlansProvider";
import { useSaving } from "../hooks/useSaving";
import { typeOptions } from "../utils/form";
import { followUpDeadline, suggestNextType } from "../utils/inspection";
import { addDays, displayDate, explainProblem } from "../utils/plans";
import classes from "../App.module.css";

const TYPES = typeOptions.map((option) => option.label);
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// What to tell the inspector about the type of a visit to `school` on `date`.
// A follow-up has to take place within six months of the last inspection, so
// the suggestion depends on the planned date, not on today.
function typeAdvice(school, date, type) {
  if (!school) {
    return {
      title: "Select a school first",
      text: "Choose a school to see which type is suggested.",
    };
  }
  if (!school.lastIso) {
    return type === "Follow-up"
      ? {
          warning: true,
          title: "No previous inspection to follow up",
          text: `${school.name} has not been inspected yet. Routine is suggested for a first inspection.`,
        }
      : {
          title: "No previous inspection",
          text: "Routine is suggested for a first inspection. You can change it.",
        };
  }
  const deadline = displayDate(followUpDeadline(school.lastIso));
  const last = `${school.name} was last inspected on ${school.date}.`;
  if (suggestNextType(school.lastIso, date) === "Follow-up") {
    return {
      title: "Inspected less than 6 months before this visit",
      text: `${last} A follow-up is possible until ${deadline}. Follow-up is suggested. You can change it.`,
    };
  }
  return type === "Follow-up"
    ? {
        warning: true,
        title: "Too late for a follow-up on this date",
        text: `${last} A follow-up has to take place by ${deadline}. Choose an earlier date, or plan a routine inspection.`,
      }
    : {
        title: "More than 6 months since the last inspection",
        text: `${last} A follow-up was possible until ${deadline}, so Routine is suggested. You can change it.`,
      };
}

export function PlanVisitPage() {
  const [params] = useSearchParams();
  const { loading, error, refetch } = usePlanner();

  if (loading) {
    return (
      <Page size="narrow">
        <CircularLoader />
      </Page>
    );
  }
  if (error) {
    return (
      <Page size="narrow">
        <BackLink to="/plan">Inspection plan</BackLink>
        <NoticeBox error title="Could not load your schools">
          {error.message}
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
  // starts a fresh form when a link names another school.
  const schoolId = params.get("school") ?? "";
  return <PlanVisitForm key={schoolId} linkedSchoolId={schoolId} />;
}

function PlanVisitForm({ linkedSchoolId }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { schools, plans, today } = usePlanner();
  const { addPlan } = usePlans();
  const { saving, problem, run } = useSaving();

  const [schoolId, setSchoolId] = useState(linkedSchoolId);
  const [date, setDate] = useState(addDays(1));
  const [time, setTime] = useState("");
  const [chosenType, setChosenType] = useState(null); // null = use the suggestion
  const [note, setNote] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const school = schools.find((item) => item.id === schoolId);
  const validDate = DATE.test(date);
  const suggested = suggestNextType(school?.lastIso, validDate ? date : today);
  const type = chosenType ?? suggested;
  const advice = typeAdvice(school, validDate ? date : today, type);

  const errors = {
    school: school ? "" : "Select a school",
    date: !validDate
      ? "Choose a date"
      : date < today
        ? "Choose today or a later date"
        : "",
  };
  const invalid = Boolean(errors.school || errors.date);

  // A second visit to the same school is allowed, but worth a warning.
  const existing = plans.find(
    (plan) => plan.schoolId === schoolId && plan.state === "upcoming",
  );

  // Back to the page the inspector came from: the school list, a school or
  // the plan. A link that was opened directly has no page before it.
  const cancel = () =>
    location.key === "default" ? navigate("/plan") : navigate(-1);
  // Where the saved visit is shown: the school list when the form was opened
  // from there, otherwise the inspection plan.
  const returnTo = location.state?.returnTo ?? "/plan";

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
    if (saved) navigate(returnTo, { state: { added: school.name, date } });
  }

  return (
    <Page size="narrow">
      {returnTo === "/" ? (
        <BackLink />
      ) : (
        <BackLink to="/plan">Inspection plan</BackLink>
      )}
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
                <dt>Location</dt>
                <dd>
                  <SchoolLocation school={school} showCoordinates />
                </dd>
              </div>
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
                warning
                title="This school already has a planned visit"
              >
                {school.name} is planned for {displayDate(existing.date)}. You
                can still add another visit.
              </NoticeBox>
            )}
          </>
        )}
      </Panel>
      <Panel title="Date and time">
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
          {TYPES.map((choice) => (
            <div
              key={choice}
              className={
                classes.typeChoice +
                (type === choice && school ? " " + classes.selectedChoice : "")
              }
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
        <Button primary loading={saving} onClick={save}>
          Save visit
        </Button>
      </Actions>
    </Page>
  );
}

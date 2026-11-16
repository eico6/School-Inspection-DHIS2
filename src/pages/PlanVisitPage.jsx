import React, { useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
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
import { useSchools } from "../hooks/SchoolsProvider";
import { usePlans } from "../hooks/PlansProvider";
import { displayDate } from "../preview/PreviewContext";
import { addDays, planState, toDateString } from "../utils/plans";
import { typeOptions } from "../utils/form";
import classes from "../App.module.css";

const TYPES = typeOptions.map((option) => option.label);

export function PlanVisitPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { schools, loading, error, refetch } = useSchools();
  const { plans, addPlan } = usePlans();

  const today = toDateString();
  const [schoolId, setSchoolId] = useState(params.get("school") ?? "");
  const [date, setDate] = useState(addDays(1));
  const [time, setTime] = useState("");
  const [chosenType, setChosenType] = useState(null); // null = use the suggestion
  const [note, setNote] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const school = schools.find((item) => item.id === schoolId);
  const type = chosenType ?? school?.suggested ?? "Routine";

  const errors = {
    school: school ? "" : "Select a school",
    date: !date
      ? "Choose a date"
      : date < today
        ? "Choose today or a later date"
        : "",
  };
  const invalid = Boolean(errors.school || errors.date);

  // A second visit to the same school is allowed, but worth a warning.
  const existing = plans.find(
    (plan) =>
      plan.schoolId === schoolId && planState(plan, today) === "upcoming",
  );

  function save() {
    setSubmitted(true);
    if (invalid) return;
    addPlan({ schoolId, date, time, type, note: note.trim() });
    navigate("/plan", { state: { added: school.name, date } });
  }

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

  return (
    <Page size="narrow">
      <BackLink to="/plan">Inspection plan</BackLink>
      <Heading
        title="Plan visit"
        subtitle="Choose the school, the date and the type of inspection"
      />
      <Panel title="School and date">
        <div className={classes.twoColumns}>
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
          <div>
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
              onChange={({ value }) => setTime(value)}
            />
          </div>
        </div>
        {existing && (
          <NoticeBox warning title="This school already has a planned visit">
            {school.name} is planned for {displayDate(existing.date)}. You can
            still add another visit.
          </NoticeBox>
        )}
      </Panel>
      <Panel title="Inspection type">
        <NoticeBox
          title={
            !school
              ? "Select a school first"
              : school.suggested === "Follow-up"
                ? "Inspected in the last 6 months"
                : school.date
                  ? "Last inspection more than 6 months ago"
                  : "No previous inspection"
          }
        >
          {!school
            ? "Choose a school to see which type is suggested."
            : school.date
              ? `${school.name} was last inspected on ${school.date}. ${school.suggested} is suggested. You can change it.`
              : "Routine is suggested for a first inspection. You can change it."}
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
                    {school?.suggested === choice && (
                      <Tag neutral>Suggested</Tag>
                    )}
                  </span>
                }
              />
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
      <Actions>
        <Button onClick={() => navigate("/plan")}>Cancel</Button>
        <Button primary onClick={save}>
          Save visit
        </Button>
      </Actions>
    </Page>
  );
}

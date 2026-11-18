import React, { useState } from "react";
import { useNavigate, useParams } from "react-router";
import {
  Button,
  InputField,
  Radio,
  NoticeBox,
  SingleSelectField,
  SingleSelectOption,
  Tag,
} from "@dhis2/ui";
import {
  Page,
  Heading,
  Panel,
  BackLink,
  Steps,
  Actions,
  MissingSchool,
} from "../components/InspectionLayout";
import { usePreview } from "../preview/PreviewContext";
import { useSchools } from "../hooks/SchoolsProvider";
import { typeOptions } from "../utils/form";
import { toDateString } from "../utils/plans";
import classes from "../App.module.css";

export function StartInspectionPage() {
  const { schoolId } = useParams();
  const navigate = useNavigate();
  const preview = usePreview();
  const { schools, loading } = useSchools();
  const [selectedId, setSelectedId] = useState("");
  const school = schools.find((item) => item.id === (schoolId || selectedId));
  const draft = school && preview.drafts[school.id];
  const type = draft?.type ?? school?.suggested ?? "Follow-up";
  const today = toDateString();
  const date = draft?.date ?? today;
  const dateError = !date
    ? "Choose the inspection date"
    : date > today
      ? "The inspection date cannot be in the future"
      : "";
  if (schoolId && !school) return <MissingSchool />;
  const update = (changes) => preview.updateDraft(school, changes);
  return (
    <Page size="narrow">
      <BackLink />
      <Heading
        title={schoolId ? "Start inspection" : "New inspection"}
        subtitle={
          schoolId ? school.name : "Choose the school you are inspecting"
        }
      />
      <Steps school={school} type={type} active="start" />
      <Panel title="Confirm school and date">
        <div className={classes.twoColumns}>
          <div>
            {schoolId ? (
              <>
                <InputField
                  label="School"
                  name="school-name"
                  value={school.name}
                  readOnly
                />
                <BackLink to="/inspect">Change school</BackLink>
              </>
            ) : (
              <SingleSelectField
                label="School"
                selected={selectedId}
                onChange={({ selected }) => setSelectedId(selected)}
                placeholder={loading ? "Loading schools…" : "Select a school"}
                disabled={loading}
                filterable
              >
                {schools.map((item) => (
                  <SingleSelectOption
                    key={item.id}
                    value={item.id}
                    label={item.name}
                  />
                ))}
              </SingleSelectField>
            )}
          </div>
          <div>
            <InputField
              label="Inspection date"
              name="inspection-date"
              type="date"
              max={today}
              required
              value={date}
              error={Boolean(dateError)}
              validationText={dateError}
              disabled={!school}
              onChange={({ value }) => update({ date: value })}
            />
          </div>
        </div>
      </Panel>
      <Panel title="Inspection type">
        <NoticeBox
          title={
            !school
              ? "Select a school first"
              : type === "Routine"
                ? "Suggested type: " + school.suggested
                : school.suggested === "Follow-up"
                  ? "Inspected in the last 6 months"
                  : school.date
                    ? "Last inspection more than 6 months ago"
                    : "No previous inspection"
          }
        >
          {!school ? (
            <span className={classes.developerNote}>
              Choose a school to preview its inspection flow.
            </span>
          ) : type === "Routine" ? (
            "You can change the suggested inspection type."
          ) : school.date ? (
            school.name +
            " was last inspected on " +
            school.date +
            ". " +
            school.suggested +
            " is suggested. You can change it."
          ) : (
            "Routine is suggested for a first inspection. You can change it."
          )}
        </NoticeBox>
        <fieldset className={classes.typeChoices} disabled={!school}>
          <legend>Type</legend>
          {typeOptions.map(({ label: choice }) => (
            <div
              key={choice}
              className={
                classes.typeChoice +
                (type === choice && school ? " " + classes.selectedChoice : "")
              }
            >
              <Radio
                name="inspection-type"
                value={choice}
                checked={!!school && type === choice}
                disabled={!school}
                onChange={() => update({ type: choice })}
                label={
                  <span className={classes.choiceLabel}>
                    {choice}
                    {school?.suggested === choice && (
                      <Tag neutral>Suggested</Tag>
                    )}
                  </span>
                }
              />
              <p>
                {choice === "Follow-up"
                  ? "Tick the previous recommendations that are done, then fill in the form."
                  : "Standard inspection: administration, infrastructure and resources."}
              </p>
            </div>
          ))}
        </fieldset>
      </Panel>
      <Actions>
        <Button onClick={() => navigate("/")}>Cancel</Button>
        <Button
          primary
          disabled={!school || Boolean(dateError)}
          onClick={() => {
            update({ type, date });
            navigate(
              "/schools/" +
                school.id +
                "/inspect/" +
                (type === "Follow-up" ? "previous" : "form"),
            );
          }}
        >
          Start {school ? type.toLowerCase() : "inspection"}
        </Button>
      </Actions>
    </Page>
  );
}

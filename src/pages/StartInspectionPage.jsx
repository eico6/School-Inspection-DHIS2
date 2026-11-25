import React from "react";
import { useNavigate, useParams } from "react-router";
import {
  Button,
  CircularLoader,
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
import { DraftInProgress } from "../components/DraftInProgress";
import { usePreview } from "../preview/PreviewContext";
import { useSchools } from "../hooks/SchoolsProvider";
import { typeOptions } from "../utils/form";
import { toDateString } from "../utils/plans";
import { followUpDeadline, formatDate } from "../utils/inspection";
import { useOutbox } from "../offline/OfflineProvider";
import {
  DUPLICATE_INSPECTION_DATE,
  hasInspectionOnDate,
  hasQueuedInspectionOnDate,
} from "../utils/inspectionDates";
import classes from "../App.module.css";

export function StartInspectionPage() {
  const { schoolId } = useParams();
  const navigate = useNavigate();
  const preview = usePreview();
  const { schools, loading } = useSchools();
  const { items } = useOutbox();
  const school = schools.find((item) => item.id === schoolId);
  const draft = school && preview.drafts[school.id];
  const today = toDateString();
  const date = draft?.date ?? today;
  // A follow-up needs an earlier inspection of the school, at most six months
  // before the inspection date. Otherwise only a routine inspection is offered.
  const deadline = school?.lastIso ? followUpDeadline(school.lastIso) : null;
  const canFollowUp =
    Boolean(deadline) &&
    date >= school.lastIso.slice(0, 10) &&
    date <= deadline;
  const type = canFollowUp
    ? (draft?.type ?? school?.suggested ?? "Follow-up")
    : "Routine";
  const dateError = !date
    ? "Choose the inspection date"
    : date > today
      ? "The inspection date cannot be in the future"
      : hasInspectionOnDate(school?.inspections, date) ||
          hasQueuedInspectionOnDate(items, school?.id, date)
        ? DUPLICATE_INSPECTION_DATE
        : "";
  if (schoolId && !school) return <MissingSchool />;
  if (!preview.loaded) {
    return (
      <Page size="narrow">
        <CircularLoader aria-label="Loading" />
      </Page>
    );
  }
  // One draft at a time: finish or discard it before another school.
  if (preview.saved && preview.saved.schoolId !== schoolId) {
    return (
      <Page size="narrow">
        <BackLink />
        <Heading
          title="Finish your draft first"
          subtitle="Only one inspection can be in progress on this device."
        />
        <DraftInProgress note="Continue this inspection, or discard it to start another." />
      </Page>
    );
  }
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
                selected=""
                onChange={({ selected }) =>
                  navigate("/schools/" + selected + "/inspect")
                }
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
              : !school.date
                ? "No previous inspection"
                : canFollowUp
                  ? "Inspected in the last 6 months"
                  : "Last inspection more than 6 months before this date"
          }
        >
          {!school
            ? null
            : !school.date
              ? "This school has not been inspected before, so this is a routine inspection. A follow-up is possible after the first inspection."
              : canFollowUp
                ? school.name +
                  " was last inspected on " +
                  school.date +
                  ". A follow-up is possible until " +
                  formatDate(deadline) +
                  "."
                : school.name +
                  " was last inspected on " +
                  school.date +
                  ". A follow-up has to be within 6 months of the last inspection, so this is a routine inspection."}
        </NoticeBox>
        <fieldset className={classes.typeChoices} disabled={!school}>
          <legend>Type</legend>
          {typeOptions
            .filter(({ label }) => label !== "Follow-up" || canFollowUp)
            .map(({ label: choice }) => (
            <div
              key={choice}
              className={
                classes.typeChoice +
                (type === choice && school ? " " + classes.selectedChoice : "")
              }
              // The whole box selects the type, not only the radio button.
              onClick={() => school && update({ type: choice })}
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
                  : school?.openRecommendations > 0
                    ? "Standard inspection. You can tick the earlier recommendations that are done first."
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
                (type === "Follow-up" || school.openRecommendations > 0
                  ? "previous"
                  : "form"),
            );
          }}
        >
          Start {school ? type.toLowerCase() : "inspection"}
        </Button>
      </Actions>
    </Page>
  );
}

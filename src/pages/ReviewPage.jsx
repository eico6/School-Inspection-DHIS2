import React from "react";
import { useAlert } from "@dhis2/app-runtime";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import {
  Button,
  CircularLoader,
  IconEdit16,
  IconCheckmark24,
  NoticeBox,
} from "@dhis2/ui";
import {
  Page,
  Panel,
  Heading,
  BackLink,
  WorkflowHeading,
  Actions,
  BackButton,
  PreviewTable,
  TypeTag,
  StatusTag,
  MissingSchool,
} from "../components/InspectionLayout";
import {
  useSchoolPreview,
  usePreview,
  displayDate,
} from "../preview/PreviewContext";
import { useSchools } from "../hooks/SchoolsProvider";
import { useSubmitInspection } from "../hooks/useSubmitInspection";
import { useSchoolHistory } from "../hooks/useSchoolHistory";
import { useInspectionForm } from "../hooks/InspectionFormProvider";
import { formatAnswer, isNotApplicable, missingAnswers } from "../utils/form";
import { previousRecommendations, newRecommendations } from "../preview/data";
import classes from "../App.module.css";

function AnswerSections({ school, draft, report = false }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { form, loading, error } = useInspectionForm();
  const { entries } = useSchoolHistory(school.id);
  // The report shows the chosen visit (?event=), the review compares with the latest.
  const entry =
    (report && entries.find((item) => item.id === params.get("event"))) ||
    entries[0];
  const previousValues = entry?.values ?? {};
  if (loading) return <CircularLoader />;
  if (!form) {
    return (
      <NoticeBox error title="Could not load the inspection form">
        {error?.message}
      </NoticeBox>
    );
  }
  return form.sections.map((section, index) => (
    <Panel
      key={section.id}
      flush
      title={index + 1 + ". " + section.label}
      action={
        !report && (
          <Button
            small
            icon={<IconEdit16 />}
            onClick={() =>
              navigate(
                "/schools/" + school.id + "/inspect/form?section=" + section.id
              )
            }
          >
            Edit
          </Button>
        )
      }
    >
      <PreviewTable
        label={section.label + " answers"}
        columns={[
          { key: "question", label: "Question" },
          {
            key: "current",
            label: report ? school.date : "This visit",
            width: "230px",
          },
          ...(!report && school.date
            ? [
                {
                  key: "previous",
                  label: school.date + " · Latest",
                  width: "230px",
                },
              ]
            : []),
        ]}
        rows={section.fields.map((field) => ({
          id: field.id,
          question: field.label,
          current: report
            ? formatAnswer(field, previousValues[field.id])
            : isNotApplicable(section, field, draft.answers)
              ? <span className={classes.muted}>Not applicable</span>
              : draft.answers[field.id] !== undefined &&
                draft.answers[field.id] !== ""
              ? formatAnswer(field, draft.answers[field.id])
              : <span className={classes.muted}>Not answered</span>,
          previous: formatAnswer(field, previousValues[field.id]),
        }))}
      />
    </Panel>
  ));
}

function RecommendationList({ items }) {
  return (
    <ul className={classes.recommendations}>
      {items.map((item) => (
        <li className={classes.staticRecommendation} key={item.id}>
          <span>{item.text}</span>
          <StatusTag status={item.status} />
        </li>
      ))}
    </ul>
  );
}

export function ReviewPage() {
  const { school, draft } = useSchoolPreview();
  const { clearDraft } = usePreview();
  const { refetch } = useSchools();
  const { form } = useInspectionForm();
  const { submit, submitting, errors } = useSubmitInspection();
  const { show: showIncomplete } = useAlert(
    "Not all mandatory questions are answered",
    { critical: true, duration: 8000 },
  );
  const navigate = useNavigate();
  if (!school) return <MissingSchool />;
  const base = "/schools/" + school.id;

  const missing = form ? missingAnswers(form.sections, draft.answers) : [];

  async function handleSubmit() {
    if (missing.length > 0) {
      showIncomplete();
      return; // nothing is sent until every mandatory question is answered
    }
    const report = await submit(school, draft);
    if (!report) return; // keep the draft and show the errors
    const submitted = { ...draft };
    clearDraft(school.id);
    refetch();
    navigate(base + "/confirmation-preview", { state: { submitted } });
  }
  return (
    <Page>
      <WorkflowHeading
        title="Review inspection"
        school={school}
        draft={draft}
        active="review"
      />
      <aside className={classes.developerNotice} role="note">
        <h2>Review preview</h2>
        <p>
          Check the layout and example comparison. Validation and submission
          will be connected in later iterations.
        </p>
      </aside>
      <Panel>
        <div className={classes.summary}>
          <div>
            <span className={classes.muted}>Previous recommendations</span>
            <p className={school.date ? classes.developerNote : undefined}>
              {school.date ? "3 examples" : "None"}
            </p>
          </div>
          <div>
            <span className={classes.muted}>New recommendations</span>
            <p className={classes.developerNote}>2 examples</p>
          </div>
          <div>
            <span className={classes.muted}>Compared with</span>
            <p>
              {school.date ? "Latest inspection" : "No previous inspection"}
            </p>
          </div>
          {school.date && draft.type === "Follow-up" && (
            <Button
              small
              icon={<IconEdit16 />}
              onClick={() => navigate(base + "/inspect/previous")}
            >
              Edit previous recommendations
            </Button>
          )}
        </div>
      </Panel>
      <AnswerSections school={school} draft={draft} />
      <Panel
        title={
          <>
            Recommendations from this inspection{" "}
            <span className={classes.developerNote}>(2 examples)</span>
          </>
        }
      >
        <RecommendationList items={newRecommendations} />
      </Panel>
      {errors.length > 0 && (
        <NoticeBox error title="Inspection not saved">
          <ul>
            {errors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </NoticeBox>
      )}
      <Actions
        back={
          <BackButton
            onClick={() => navigate(base + "/inspect/recommendations")}
          >
            Back to recommendations
          </BackButton>
        }
      >
        <Button
          primary
          loading={submitting}
          disabled={submitting || !form}
          onClick={handleSubmit}
        >
          Submit inspection
        </Button>
      </Actions>
      <div className={classes.previewLink}>
        <Button onClick={() => navigate(base + "/confirmation-preview")}>
          <span className={classes.developerNote}>
            Preview confirmation screen
          </span>
        </Button>
      </div>
    </Page>
  );
}

export function ReportPage() {
  const { school, draft } = useSchoolPreview();
  const navigate = useNavigate();
  if (!school) return <MissingSchool />;
  const base = "/schools/" + school.id;
  return (
    <Page>
      <BackLink to={base}>{school.name}</BackLink>
      <Heading
        title="Inspection report"
        subtitle={
          school.name +
          (school.date
            ? " · " + school.date + " · Example inspector"
            : " · No previous inspection")
        }
      >
        {school.type && <TypeTag type={school.type} />}
      </Heading>
      {school.date ? (
        <>
          <Panel>
            <div className={classes.summary}>
              <div>
                <span className={classes.muted}>Recommendations</span>
                <p>2 not started · 1 done</p>
              </div>
              <div>
                <span className={classes.muted}>Inspection</span>
                <p>Latest visit · Example report</p>
              </div>
            </div>
          </Panel>
          <AnswerSections school={school} draft={draft} report />
          <Panel title="Recommendations from this inspection (3)">
            <RecommendationList items={previousRecommendations} />
          </Panel>
        </>
      ) : (
        <NoticeBox title="No report available">
          This school has no previous inspection.
        </NoticeBox>
      )}
      <Actions
        back={
          <BackButton onClick={() => navigate(base)}>
            Back to {school.name}
          </BackButton>
        }
      >
        <Button primary onClick={() => navigate(base + "/inspect")}>
          Start inspection
        </Button>
      </Actions>
    </Page>
  );
}

export function ConfirmationPage() {
  const { school, draft: currentDraft } = useSchoolPreview();
  const navigate = useNavigate();
  // After a real submit the draft is cleared, so the page shows what was sent.
  const draft = useLocation().state?.submitted ?? currentDraft;
  if (!school) return <MissingSchool />;
  return (
    <Page size="confirmation">
      <aside className={classes.developerNotice} role="note">
        <h2>Confirmation screen preview</h2>
        <p>
          No inspection has been submitted. This shows the planned confirmation
          layout.
        </p>
      </aside>
      <Panel>
        <div className={classes.successHeading}>
          <span className={classes.successIcon}>
            <IconCheckmark24 />
          </span>
          <div>
            <h1 tabIndex={-1}>Inspection submitted</h1>
            <p className={classes.developerNote}>Example confirmation only</p>
          </div>
        </div>
        <dl className={classes.summaryList}>
          <div>
            <dt>School</dt>
            <dd>{school.name}</dd>
          </div>
          <div>
            <dt>Type</dt>
            <dd>{draft.type}</dd>
          </div>
          <div>
            <dt>Inspection date</dt>
            <dd>{displayDate(draft.date)}</dd>
          </div>
          <div>
            <dt>New recommendations</dt>
            <dd>2 examples, shown at the next follow-up</dd>
          </div>
        </dl>
        <div className={classes.inline}>
          <Button primary onClick={() => navigate("/")}>
            Back to assigned schools
          </Button>
          <Button onClick={() => navigate("/schools/" + school.id + "/review")}>
            Back to review
          </Button>
        </div>
      </Panel>
    </Page>
  );
}

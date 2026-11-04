import React from "react";
import { useNavigate } from "react-router";
import { Button, IconEdit16, IconCheckmark24, NoticeBox } from "@dhis2/ui";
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
import { useSchoolPreview, displayDate } from "../preview/PreviewContext";
import {
  sections,
  previousRecommendations,
  newRecommendations,
} from "../preview/data";
import classes from "../App.module.css";

function AnswerSections({ school, draft, report = false }) {
  const navigate = useNavigate();
  return sections.map((section, index) => (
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
                "/schools/" + school.id + "/inspect/form?section=" + section.id,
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
            ? field.previous
            : draft.answers[field.id] || (
                <span className={classes.muted}>Not answered</span>
              ),
          previous: field.previous,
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
  const navigate = useNavigate();
  if (!school) return <MissingSchool />;
  const base = "/schools/" + school.id;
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
      <Actions
        back={
          <BackButton
            onClick={() => navigate(base + "/inspect/recommendations")}
          >
            Back to recommendations
          </BackButton>
        }
      >
        <span className={classes.developerNote}>
          Submission is not connected yet
        </span>
        <Button primary disabled>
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
  const { school, draft } = useSchoolPreview();
  const navigate = useNavigate();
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

import React, { useEffect, useState } from "react";
import {
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router";
import {
  Button,
  ButtonStrip,
  CircularLoader,
  Modal,
  ModalActions,
  ModalContent,
  ModalTitle,
  IconEdit16,
  IconCheckmark24,
  NoticeBox,
} from "@dhis2/ui";
import {
  Page,
  Panel,
  CollapsiblePanel,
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
import { useFormGate } from "../hooks/useFormGate";
import { useSchoolHistory } from "../hooks/useSchoolHistory";
import { useInspectionForm } from "../hooks/InspectionFormProvider";
import { formatAnswer, isNotApplicable, missingAnswers } from "../utils/form";
import { DONE, isOpenRecommendation } from "../utils/recommendations";
import classes from "../App.module.css";

function AnswerSections({ school, draft, report = false }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { form, loading, error } = useInspectionForm();
  const showComparison =
    !report && draft?.type === "Follow-up" && Boolean(school.date);
  const { entries } = useSchoolHistory(
    report || showComparison ? school.id : undefined,
  );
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
    <CollapsiblePanel
      key={section.id}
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
          ...(showComparison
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
          ...(showComparison && {
            previous: formatAnswer(field, previousValues[field.id]),
          }),
        }))}
      />
    </CollapsiblePanel>
  ));
}

function RecommendationList({ items, showStatus = true }) {
  return (
    <ul className={classes.recommendations}>
      {items.map((item) => (
        <li className={classes.staticRecommendation} key={item.id}>
          <span>{item.text}</span>
          {showStatus && <StatusTag status={item.status} />}
        </li>
      ))}
    </ul>
  );
}

export function ReviewPage() {
  const { school, draft } = useSchoolPreview();
  const { refetch } = useSchools();
  const { form } = useInspectionForm();
  const { submit, submitting, errors } = useSubmitInspection();
  const [confirming, setConfirming] = useState(false);
  const navigate = useNavigate();
  const gate = useFormGate(school);
  if (!school) return <MissingSchool />;
  if (!gate.hasDraft) return <Navigate to={gate.schoolPath} replace />;
  if (gate.ready && !gate.complete) {
    return (
      <Navigate
        to={gate.formPath(gate.firstIncomplete)}
        state={{ showErrors: true }}
        replace
      />
    );
  }
  const base = "/schools/" + school.id;
  const isFollowUp = draft.type === "Follow-up";
  const previousOpen = isFollowUp
    ? (school.recommendations ?? []).filter(isOpenRecommendation)
    : [];
  const previousDone = previousOpen.filter(
    (item) => draft.statuses[item.id] === DONE,
  ).length;

  const missing = form ? missingAnswers(form.sections, draft.answers) : [];

  function askToSubmit() {
    if (missing.length > 0) {
      navigate(gate.formPath(missing[0].section), {
        state: { showErrors: true },
      });
      return;
    }
    setConfirming(true);
  }

  async function handleSubmit() {
    const result = await submit(school, draft);
    setConfirming(false);
    if (!result) return;
    navigate(base + "/confirmation-preview", {
      state: { submitted: draft, queued: result.status === "queued" },
    });
    refetch();
  }
  return (
    <Page>
      <WorkflowHeading
        title="Review inspection"
        school={school}
        draft={draft}
        active="review"
      />
      <Panel>
        <div className={classes.summary}>
          {isFollowUp && (
            <div>
              <span className={classes.muted}>Previous recommendations</span>
              <p>
                {previousOpen.length
                  ? previousDone + " of " + previousOpen.length + " marked done"
                  : "None open"}
              </p>
            </div>
          )}
          <div>
            <span className={classes.muted}>New recommendations</span>
            <p>{(draft.recommendations ?? []).length || "None"}</p>
          </div>
          {isFollowUp && (
            <div>
              <span className={classes.muted}>Compared with</span>
              <p>
                {school.date ? "Latest inspection" : "No previous inspection"}
              </p>
            </div>
          )}
          {isFollowUp && school.date && (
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
          "Recommendations from this inspection (" +
          (draft.recommendations ?? []).length +
          ")"
        }
        action={
          <Button
            small
            icon={<IconEdit16 />}
            onClick={() => navigate(base + "/inspect/recommendations")}
          >
            Edit
          </Button>
        }
      >
        {(draft.recommendations ?? []).length === 0 ? (
          <p className={classes.muted}>No new recommendations.</p>
        ) : (
          <RecommendationList items={draft.recommendations} showStatus={false} />
        )}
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
          onClick={askToSubmit}
        >
          Submit inspection
        </Button>
      </Actions>
      {confirming && (
        <Modal small position="middle" onClose={() => setConfirming(false)}>
          <ModalTitle>Submit this inspection?</ModalTitle>
          <ModalContent>
            <p>
              {draft.type} inspection of {school.name} on{" "}
              {displayDate(draft.date)} will be sent to DHIS2.
            </p>
            <p>Check the answers first. You cannot change them after this.</p>
          </ModalContent>
          <ModalActions>
            <ButtonStrip end>
              <Button
                onClick={() => setConfirming(false)}
                disabled={submitting}
              >
                No, go back
              </Button>
              <Button
                primary
                loading={submitting}
                disabled={submitting}
                onClick={handleSubmit}
              >
                Yes, submit
              </Button>
            </ButtonStrip>
          </ModalActions>
        </Modal>
      )}
    </Page>
  );
}

export function ReportPage() {
  const { school, draft } = useSchoolPreview();
  const { entries } = useSchoolHistory(school?.id);
  const [params] = useSearchParams();
  const navigate = useNavigate();
  if (!school) return <MissingSchool />;
  // The inspection chosen in the school log (?event=), or the latest.
  const entry =
    entries.find((item) => item.id === params.get("event")) ?? entries[0];
  const recommendations = entry?.recommendations ?? [];
  const base = "/schools/" + school.id;
  return (
    <Page>
      <BackLink to={base}>{school.name}</BackLink>
      <Heading
        title="Inspection report"
        subtitle={
          school.name +
          (entry
            ? " · " + entry.date + (entry.inspector ? " · " + entry.inspector : "")
            : " · No previous inspection")
        }
      >
        {school.type && <TypeTag type={school.type} />}
      </Heading>
      {entry ? (
        <>
          <Panel>
            <div className={classes.summary}>
              <div>
                <span className={classes.muted}>Recommendations</span>
                <p>
                  {recommendations.filter(isOpenRecommendation).length} open ·{" "}
                  {recommendations.filter((item) => item.status === DONE).length}{" "}
                  done
                </p>
              </div>
              <div>
                <span className={classes.muted}>Inspection</span>
                <p>{entry?.type ?? "Inspection"} · {entry?.date}</p>
              </div>
            </div>
          </Panel>
          <AnswerSections school={school} draft={draft} report />
          <Panel
            title={
              "Recommendations from this inspection (" +
              recommendations.length +
              ")"
            }
          >
            {recommendations.length === 0 ? (
              <p className={classes.muted}>No recommendations.</p>
            ) : (
              <RecommendationList items={recommendations} />
            )}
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
  const { clearDraft } = usePreview();
  const navigate = useNavigate();
  const submittedDraft = useLocation().state?.submitted;
  const queued = Boolean(useLocation().state?.queued); 
  useEffect(() => {
    if (submittedDraft && school) clearDraft(school.id);
  }, [submittedDraft, school?.id]);
  const draft = submittedDraft ?? currentDraft;
  if (!school) return <MissingSchool />;
  return (
    <Page size="confirmation">
      {!submittedDraft && (
        <aside className={classes.developerNotice} role="note">
          <h2>Confirmation screen preview</h2>
          <p>
            No inspection has been submitted. This shows the planned
            confirmation layout.
          </p>
        </aside>
      )}
      <Panel>
        <div className={classes.successHeading}>
          <span className={classes.successIcon}>
            <IconCheckmark24 />
          </span>
          <div>
            <h1 tabIndex={-1}>
              {queued ? "Inspection saved on this device" : "Inspection submitted"}
            </h1>
            {queued ? (
              <p>
                There is no connection to DHIS2. It will be sent automatically
                when you are back online.
              </p>
            ) : (
              !submittedDraft && (
                <p className={classes.developerNote}>
                  Example confirmation only
                </p>
              )
            )}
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
            <dd>
              {(draft.recommendations ?? []).length
                ? (draft.recommendations ?? []).length +
                  ", shown at the next follow-up"
                : "None"}
            </dd>
          </div>
        </dl>
        <div className={classes.inline}>
          <Button primary onClick={() => navigate("/")}>
            Back to assigned schools
          </Button>
          <Button onClick={() => navigate("/schools/" + school.id)}>
            Go to {school.name}
          </Button>
        </div>
      </Panel>
    </Page>
  );
}

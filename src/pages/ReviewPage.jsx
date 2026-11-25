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
  BackLink,
  WorkflowHeading,
  Actions,
  BackButton,
  PreviewTable,
  StatusTag,
  MissingSchool,
  usePageTitle,
} from "../components/InspectionLayout";
import {
  useSchoolPreview,
  usePreview,
  displayDate,
} from "../preview/PreviewContext";
import { useSchools } from "../hooks/SchoolsProvider";
import { useSubmitInspection } from "../hooks/useSubmitInspection";
import { DraftControls } from "../components/DraftControls";
import { useFormGate } from "../hooks/useFormGate";
import { useSchoolHistory } from "../hooks/useSchoolHistory";
import { useSchoolCensus } from "../hooks/useSchoolCensus";
import { useInspectionForm } from "../hooks/InspectionFormProvider";
import { useOutbox } from "../offline/OfflineProvider";
import {
  DUPLICATE_INSPECTION_DATE,
  hasInspectionOnDate,
  hasQueuedInspectionOnDate,
} from "../utils/inspectionDates";
import {
  changesSinceLastVisit,
  formatAnswer,
  isAnswered,
  isNotApplicable,
  missingAnswers,
  visibleFields,
} from "../utils/form";
import {
  censusDifference,
  censusLabel,
} from "../utils/census";
import { unusualAnswers } from "../utils/warnings";
import {
  DONE,
  NOT_DONE,
  isOpenRecommendation,
} from "../utils/recommendations";
import classes from "../App.module.css";

// The answers that differ clearly from the school census:
// [{ id, label, note }].
function censusDifferences(form, draft, census) {
  return (form?.sections ?? []).flatMap((section) =>
    visibleFields(section, draft.answers)
      .map((field) => ({
        id: field.id,
        label: field.label,
        note: censusDifference(field, draft.answers[field.id], census[field.id]),
      }))
      .filter((item) => item.note),
  );
}

function AnswerSections({
  school,
  draft,
  report = false,
  census = {},
  openSections = {},
  onToggleSection,
}) {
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
  // In the report: the inspection before the one shown (entries are newest
  // first), to compare with.
  const reportIndex = report && entry ? entries.indexOf(entry) : -1;
  const earlier = reportIndex >= 0 ? entries[reportIndex + 1] : undefined;
  if (loading) return <CircularLoader aria-label="Loading" />;
  if (!form) {
    return (
      <NoticeBox error title="Could not load the inspection form">
        {error?.message}
      </NoticeBox>
    );
  }
  return form.sections.map((section, index) => {
    if (report) {
      return (
        <CollapsiblePanel
          key={section.id}
          title={index + 1 + ". " + section.label}
        >
          {entry && (
            <ReportTable
              section={section}
              entry={entry}
              earlier={earlier}
              census={census}
            />
          )}
        </CollapsiblePanel>
      );
    }
    return (
      <CollapsiblePanel
        key={section.id}
        title={index + 1 + ". " + section.label}
        open={openSections[section.id] ?? true}
        onToggle={(open) => onToggleSection?.(section.id, open)}
        action={
          !report && (
            <Button
              small
              icon={<IconEdit16 />}
              aria-label={"Edit " + section.label}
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
              width: "340px",
            },
          ]}
          rows={section.fields.map((field) => {
            const notApplicable = isNotApplicable(section, field, draft.answers);
            const answer = draft.answers[field.id];
            const difference =
              !report &&
              !notApplicable &&
              censusDifference(field, answer, census[field.id]);
            const before = previousValues[field.id];
            // Up or down since the last visit, for numbers.
            const change =
              showComparison &&
              !notApplicable &&
              field.kind === "number" &&
              isAnswered(answer) &&
              isAnswered(before)
                ? Math.round((Number(answer) - Number(before)) * 100) / 100
                : 0;
            // What the answer can be compared with, in small print.
            const context = [
              showComparison && isAnswered(before)
                ? "Last visit: " + formatAnswer(field, before)
                : null,
              !report && census[field.id]
                ? censusLabel(field, census[field.id])
                : null,
            ].filter(Boolean);
            return {
              id: field.id,
              anchor: "answer-" + field.id, // the check list scrolls to it
              question: field.label,
              highlight: Boolean(difference),
              current: report ? (
                formatAnswer(field, before)
              ) : notApplicable ? (
                <span className={classes.muted}>Not applicable</span>
              ) : isAnswered(answer) ? (
                <>
                  <span>
                    <strong>{formatAnswer(field, answer)}</strong>
                    {change !== 0 && (
                      <span className={classes.delta}>
                        <span aria-hidden="true">
                          {change > 0 ? "▲ " : "▼ "}
                        </span>
                        <span className={classes.visuallyHidden}>
                          {change > 0 ? ", up " : ", down "}
                        </span>
                        {Math.abs(change)}
                        <span className={classes.visuallyHidden}>
                          {" "}
                          since last visit
                        </span>
                      </span>
                    )}
                  </span>
                  {context.length > 0 && (
                    <span className={classes.cellContext}>
                      {context.join(" · ")}
                    </span>
                  )}
                  {difference && (
                    <span className={classes.censusDifference}>
                      {difference}
                    </span>
                  )}
                </>
              ) : (
                <span className={classes.muted}>Not answered</span>
              ),
            };
          })}
        />
      </CollapsiblePanel>
    );
  });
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
  const { loaded } = usePreview();
  if (!school) return <MissingSchool />;
  if (!loaded) return <CircularLoader aria-label="Loading" />;
  return <SchoolReview key={school.id} school={school} draft={draft} />;
}

function SchoolReview({ school, draft }) {
  const { clearDraft } = usePreview();
  const { refetch } = useSchools();
  const { form } = useInspectionForm();
  const { submit, submitting, errors, submissionId } = useSubmitInspection();
  const { items } = useOutbox();
  const { census, loading: censusLoading } = useSchoolCensus(school.id);
  const followUpVisit = draft?.type === "Follow-up" && Boolean(school?.date);
  const { entries: history, loading: historyLoading } = useSchoolHistory(
    followUpVisit ? school.id : undefined,
  );
  const [confirming, setConfirming] = useState(false);
  const [openSections, setOpenSections] = useState({});
  const [answerToShow, setAnswerToShow] = useState(null);
  useEffect(() => {
    if (!answerToShow) return;
    const row = document.getElementById("answer-" + answerToShow.id);
    if (!row) return;
    row.scrollIntoView({ block: "center" });
    row.setAttribute("tabindex", "-1");
    row.focus({ preventScroll: true });
  }, [answerToShow]);
  const navigate = useNavigate();
  const gate = useFormGate(school);
  if (!gate.loaded) return <CircularLoader aria-label="Loading" />;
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
  if (censusLoading || (followUpVisit && historyLoading)) {
    return <CircularLoader aria-label="Loading" />;
  }
  const base = "/schools/" + school.id;
  const duplicateDate =
    hasInspectionOnDate(school.inspections, draft.date, submissionId) ||
    hasQueuedInspectionOnDate(items, school.id, draft.date, submissionId);
  const isFollowUp = draft.type === "Follow-up";
  // Earlier recommendations are ticked in a Follow-up, and in any inspection of
  // a school that still has open ones.
  const showsPrevious = isFollowUp || school.openRecommendations > 0;
  const previousOpen = showsPrevious
    ? (school.recommendations ?? []).filter(isOpenRecommendation)
    : [];
  const previousDone = previousOpen.filter(
    (item) => draft.statuses[item.id] === DONE,
  ).length;
  const newRecommendations = draft.recommendations ?? [];
  // What the school is asked about at the next follow-up: the earlier
  // recommendations that are not ticked, and the new ones.
  const notDoneBefore = previousOpen.length - previousDone;
  const stillToDo = notDoneBefore + newRecommendations.length;

  const missing = form ? missingAnswers(form.sections, draft.answers) : [];
  const differences = censusDifferences(form, draft, census);
  const changes = isFollowUp
    ? changesSinceLastVisit(form, draft.answers, history[0]?.values)
    : [];
  const unusual = unusualAnswers(form, draft.answers);
  // What the inspector should look at once more before submitting.
  const checks = [
    {
      title: "Higher than usual",
      items: unusual,
    },
    {
      title: "Different from the school records",
      items: differences.map((item) => ({
        id: item.id,
        label: item.label,
        note: item.note,
      })),
    },
    {
      title: "Changed since the last visit",
      items: changes.map((item) => ({
        id: item.id,
        label: item.label,
        note: "was " + item.from + ", now " + item.to,
      })),
    },
  ].filter((group) => group.items.length > 0);
  const checkCount = checks.reduce((sum, group) => sum + group.items.length, 0);
  const toggleSection = (id, open) =>
    setOpenSections((current) => ({ ...current, [id]: open }));
  const showAnswer = (id) => {
    const section = form?.sections.find((item) =>
      item.fields.some((field) => field.id === id),
    );
    if (!section) return;
    toggleSection(section.id, true);
    // Scroll after React has rendered the expanded section. Use a new object
    // so clicking the same warning again still scrolls to its answer.
    setAnswerToShow({ id });
  };
  const censusYears = [
    ...new Set(Object.values(census).map((item) => item.year)),
  ].sort();
  const comparedWith = [
    isFollowUp && school.date ? "Latest inspection" : null,
    censusYears.length ? "School records " + censusYears.join(", ") : null,
  ].filter(Boolean);
  // What "Nothing to check" was checked against.
  const comparedTo = [
    censusYears.length ? "the school records" : null,
    isFollowUp && history.length ? "the last visit" : null,
  ].filter(Boolean);

  function askToSubmit() {
    if (duplicateDate) return;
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
    // Sent, or saved in the outbox: the draft, also the saved copy on the
    // device, is done with. A refused or failed submit keeps it.
    clearDraft(school.id);
    if (result.status === "sent") refetch();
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
          {showsPrevious && (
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
          <div>
            <span className={classes.muted}>Compared with</span>
            <p>
              {comparedWith.length
                ? comparedWith.join(" and ")
                : isFollowUp
                  ? "No previous inspection"
                  : "No earlier data"}
            </p>
          </div>
        </div>
      </Panel>
      <NoticeBox
        warning={checkCount > 0}
        valid={checkCount === 0}
        title={
          checkCount === 0
            ? "Nothing to check"
            : checkCount === 1
              ? "Check before you submit: 1 answer"
              : "Check before you submit: " + checkCount + " answers"
        }
      >
        {checkCount === 0 ? (
          // Name only what there was to compare with.
          comparedTo.length > 0 ? (
            "The answers match " + comparedTo.join(" and ") + "."
          ) : (
            "There is no earlier data for this school to compare with."
          )
        ) : (
          <>
            {checks.map((group) => (
              <div key={group.title}>
                <strong>{group.title}</strong>
                <ul className={classes.differenceList}>
                  {group.items.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        className={classes.textButton}
                        onClick={() => showAnswer(item.id)}
                      >
                        {item.label}
                      </button>{" "}
                      – {item.note}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            If these answers are right, the school has changed since then and
            you can submit.
          </>
        )}
      </NoticeBox>
      <AnswerSections
        school={school}
        draft={draft}
        census={census}
        openSections={openSections}
        onToggleSection={toggleSection}
      />
      <Panel title="Recommendations">
        {previousOpen.length > 0 && (
          <div className={classes.stack}>
            <div className={classes.groupHeading}>
              <h3>From earlier visits ({previousOpen.length})</h3>
              <Button
                small
                icon={<IconEdit16 />}
                aria-label="Edit recommendations from earlier visits"
                onClick={() => navigate(base + "/inspect/previous")}
              >
                Edit
              </Button>
            </div>
            <RecommendationList
              items={previousOpen.map((item) => ({
                ...item,
                status: draft.statuses[item.id] === DONE ? DONE : NOT_DONE,
              }))}
            />
          </div>
        )}
        <div className={classes.stack}>
          <div className={classes.groupHeading}>
            <h3>New from this visit ({newRecommendations.length})</h3>
            <Button
              small
              icon={<IconEdit16 />}
              aria-label="Edit new recommendations"
              onClick={() => navigate(base + "/inspect/recommendations")}
            >
              Edit
            </Button>
          </div>
          {newRecommendations.length === 0 ? (
            <p className={classes.muted}>No new recommendations.</p>
          ) : (
            <RecommendationList items={newRecommendations} showStatus={false} />
          )}
        </div>
        <p>
          <strong>
            {stillToDo === 0
              ? "Nothing is left to do after this visit."
              : "Still to do after this visit: " + stillToDo}
          </strong>
          {stillToDo > 0 && showsPrevious && (
            <span className={classes.muted}>
              {" "}
              ({notDoneBefore} from earlier visits, {newRecommendations.length}{" "}
              new)
            </span>
          )}
        </p>
      </Panel>
      <div role="alert">
      {duplicateDate && (
        <NoticeBox error title="Inspection date already used">
          {DUPLICATE_INSPECTION_DATE}
          <BackLink to={base + "/inspect"}>Change inspection date</BackLink>
        </NoticeBox>
      )}
      {errors.length > 0 && (
        <NoticeBox error title="Inspection not saved">
          <ul>
            {errors.map((message) => (
              <li key={message}>{message}</li>
            ))}
          </ul>
        </NoticeBox>
      )}
      </div>
      <Actions
        back={
          <BackButton
            onClick={() => navigate(base + "/inspect/recommendations")}
          >
            Back to recommendations
          </BackButton>
        }
      >
        <DraftControls school={school} />
        <Button
          primary
          loading={submitting}
          disabled={submitting || !form || duplicateDate}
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
                Go back
              </Button>
              <Button
                primary
                loading={submitting}
                disabled={submitting}
                onClick={handleSubmit}
              >
                Submit inspection
              </Button>
            </ButtonStrip>
          </ModalActions>
        </Modal>
      )}
    </Page>
  );
}

export function ConfirmationPage() {
  const { school } = useSchoolPreview();
  const { clearDraft } = usePreview();
  const navigate = useNavigate();
  const submittedDraft = useLocation().state?.submitted;
  const queued = Boolean(useLocation().state?.queued);
  usePageTitle(
    submittedDraft
      ? queued
        ? "Inspection saved on this device"
        : "Inspection submitted"
      : undefined,
  );
  useEffect(() => {
    if (submittedDraft && school) clearDraft(school.id);
  }, [submittedDraft, school?.id]);
  if (!school) return <MissingSchool />;
  if (!submittedDraft) {
    return <Navigate to={"/schools/" + school.id} replace />;
  }

  return (
    <Page size="confirmation">
      <Panel>
        <div className={classes.successHeading}>
          <span className={classes.successIcon}>
            <IconCheckmark24 />
          </span>
          <div>
            <h1 tabIndex={-1}>
              {queued ? "Inspection saved on this device" : "Inspection submitted"}
            </h1>
            {queued && (
              <p>
                There is no connection to DHIS2. It will be sent automatically
                when you are back online.
              </p>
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
            <dd>{submittedDraft.type}</dd>
          </div>
          <div>
            <dt>Inspection date</dt>
            <dd>{displayDate(submittedDraft.date)}</dd>
          </div>
          <div>
            <dt>New recommendations</dt>
            <dd>
              {(submittedDraft.recommendations ?? []).length
                ? (submittedDraft.recommendations ?? []).length +
                  ", shown at the next follow-up"
                : "None"}
            </dd>
          </div>
        </dl>
        <div className={classes.inline}>
          <Button primary onClick={() => navigate("/")}>
            Back to dashboard
          </Button>
          <Button onClick={() => navigate("/schools/" + school.id)}>
            Go to {school.name}
          </Button>
        </div>
      </Panel>
    </Page>
  );
}

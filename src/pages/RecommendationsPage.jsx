import React, { useState } from "react";
import { Navigate, useNavigate } from "react-router";
import {
  Button,
  ButtonStrip,
  Checkbox,
  Modal,
  ModalActions,
  ModalContent,
  ModalTitle,
  NoticeBox,
  TextAreaField,
  CircularLoader,
  IconAdd16,
  IconEdit16,
  IconDelete16,
} from "@dhis2/ui";
import {
  Page,
  Panel,
  WorkflowHeading,
  Actions,
  BackButton,
  MissingSchool,
} from "../components/InspectionLayout";
import { useSchoolPreview } from "../preview/PreviewContext";
import { DraftControls } from "../components/DraftControls";
import { useFormGate } from "../hooks/useFormGate";
import { useSchoolHistory } from "../hooks/useSchoolHistory";
import { formatDate } from "../utils/inspection";
import {
  DONE,
  NOT_DONE,
  isOpenRecommendation,
  newRecommendationId,
} from "../utils/recommendations";
import classes from "../App.module.css";

export function PreviousRecommendationsPage() {
  const { school, draft, update } = useSchoolPreview();
  // Shown in a Follow-up, and in any inspection of a school that still has
  // open recommendations (a Routine after the follow-up window, for example).
  const showsPrevious =
    draft?.type === "Follow-up" || school?.openRecommendations > 0;
  const { entries } = useSchoolHistory(showsPrevious ? school?.id : undefined);
  const navigate = useNavigate();
  if (!school) return <MissingSchool />;
  const base = "/schools/" + school.id;
  if (!showsPrevious) return <Navigate to={base + "/inspect/form"} replace />;
  // Every recommendation of the school that is not done yet, oldest first.
  const open = (school.recommendations ?? [])
    .filter(isOpenRecommendation)
    .sort((a, b) => a.occurredAt.localeCompare(b.occurredAt));
  // Unticked = not done. A recommendation is done only when the inspector ticks it.
  const isDone = (item) => draft.statuses[item.id] === DONE;
  const doneCount = open.filter(isDone).length;
  const fromWhen = (item) => {
    const entry = entries.find((visit) => visit.id === item.inspectionId);
    return [formatDate(item.occurredAt), entry?.type].filter(Boolean).join(" · ");
  };
  return (
    <Page size="narrow">
      <WorkflowHeading
        title="Previous recommendations"
        school={school}
        draft={draft}
        active="previous"
      />
      {open.length === 0 ? (
        <NoticeBox title="No open recommendations">
          {school.date
            ? "Every earlier recommendation is done. Continue to the inspection form."
            : "This school has no previous inspection. Continue to the inspection form."}
        </NoticeBox>
      ) : (
        <Panel
          title={"Open recommendations (" + open.length + ")"}
          action={
            <span className={classes.muted}>
              {doneCount} of {open.length} done
            </span>
          }
        >
          <p className={classes.muted}>
            Tick each recommendation the school has dealt with. Leave it
            unticked if it is not done yet.
          </p>
          <ul className={classes.checklist}>
            {open.map((item) => (
              <li key={item.id}>
                <Checkbox
                  name={"recommendation-" + item.id}
                  checked={isDone(item)}
                  onChange={({ checked }) =>
                    update({
                      statuses: {
                        ...draft.statuses,
                        [item.id]: checked ? DONE : NOT_DONE,
                      },
                    })
                  }
                  label={
                    <span className={classes.cellStack}>
                      {item.text}
                      <span className={classes.muted}>
                        From {fromWhen(item)}
                      </span>
                    </span>
                  }
                />
              </li>
            ))}
          </ul>
          {school.date && (
            <div className={classes.inline}>
              <Button small onClick={() => navigate(base + "/report")}>
                Show all answers from last inspection
              </Button>
            </div>
          )}
        </Panel>
      )}
      <Actions
        back={
          <BackButton onClick={() => navigate(base + "/inspect")}>
            Back
          </BackButton>
        }
      >
        <Button primary onClick={() => navigate(base + "/inspect/form")}>
          Continue to inspection form
        </Button>
      </Actions>
    </Page>
  );
}

export function RecommendationsPage() {
  const { school, draft, update } = useSchoolPreview();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(null); // { id, text }: id is null when new
  const [removing, setRemoving] = useState(null); // the recommendation to remove
  const [tried, setTried] = useState(false); // Save was pressed
  const gate = useFormGate(school);
  if (!school) return <MissingSchool />;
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
  const base = "/schools/" + school.id;
  const recommendations = draft.recommendations ?? [];
  const setRecommendations = (next) => update({ recommendations: next });

  const closeEditor = () => {
    setEditing(null);
    setTried(false);
  };
  const text = editing?.text.trim() ?? "";
  function save() {
    setTried(true);
    if (!text) return;
    setRecommendations(
      editing.id
        ? recommendations.map((item) =>
            item.id === editing.id ? { ...item, text } : item,
          )
        : [...recommendations, { id: newRecommendationId(), text }],
    );
    closeEditor();
  }

  return (
    <Page size="medium">
      <WorkflowHeading
        title="Recommendations"
        school={school}
        draft={draft}
        active="recommendations"
      />
      <p className={classes.muted}>
        What should the school improve? These become the checklist for the next
        follow-up visit.
      </p>
      <Panel
        title={
          "Recommendations from this inspection (" +
          recommendations.length +
          ")"
        }
        action={
          <Button
            small
            primary
            icon={<IconAdd16 />}
            onClick={() => setEditing({ id: null, text: "" })}
          >
            New recommendation
          </Button>
        }
      >
        {recommendations.length === 0 ? (
          <p className={classes.muted}>
            No recommendations yet. Use "New recommendation" to add one, or
            continue if the school needs no improvements.
          </p>
        ) : (
          <ul className={classes.recommendations}>
            {recommendations.map((item) => (
              <li className={classes.staticRecommendation} key={item.id}>
                <span>{item.text}</span>
                <span className={classes.inline}>
                  <Button
                    small
                    icon={<IconEdit16 />}
                    aria-label={"Edit recommendation: " + item.text}
                    onClick={() => setEditing({ id: item.id, text: item.text })}
                  >
                    Edit
                  </Button>
                  <Button
                    small
                    icon={<IconDelete16 />}
                    aria-label={"Remove recommendation: " + item.text}
                    onClick={() => setRemoving(item)}
                  >
                    Remove
                  </Button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <Actions
        back={
          <BackButton
            onClick={() => navigate(base + "/inspect/form?section=resources")}
          >
            Back to inspection form
          </BackButton>
        }
      >
        <DraftControls school={school} />
        <Button primary onClick={() => navigate(base + "/review")}>
          Review inspection
        </Button>
      </Actions>

      {editing && (
        <Modal position="middle" onClose={closeEditor}>
          <ModalTitle>
            {editing.id ? "Edit recommendation" : "New recommendation"}
          </ModalTitle>
          <ModalContent>
            <TextAreaField
              label="What should be improved"
              name="recommendation"
              value={editing.text}
              onChange={({ value }) => setEditing({ ...editing, text: value })}
              placeholder="For example: Fix the leaking roof"
              rows={3}
              required
              error={tried && !text}
              validationText={tried && !text ? "Describe the improvement" : ""}
            />
          </ModalContent>
          <ModalActions>
            <ButtonStrip end>
              <Button onClick={closeEditor}>Cancel</Button>
              <Button primary onClick={save}>
                Save
              </Button>
            </ButtonStrip>
          </ModalActions>
        </Modal>
      )}
      {removing && (
        <Modal small position="middle" onClose={() => setRemoving(null)}>
          <ModalTitle>Remove this recommendation?</ModalTitle>
          <ModalContent>
            <p>"{removing.text}"</p>
            <p>It will not be saved with this inspection.</p>
          </ModalContent>
          <ModalActions>
            <ButtonStrip end>
              <Button onClick={() => setRemoving(null)}>Keep recommendation</Button>
              <Button
                destructive
                onClick={() => {
                  setRecommendations(
                    recommendations.filter((item) => item.id !== removing.id),
                  );
                  setRemoving(null);
                }}
              >
                Remove recommendation
              </Button>
            </ButtonStrip>
          </ModalActions>
        </Modal>
      )}
    </Page>
  );
}

import React, { useState } from "react";
import { Navigate, useNavigate } from "react-router";
import {
  Button,
  NoticeBox,
  Radio,
  TextAreaField,
  IconAdd24,
  IconEdit16,
  IconDelete16,
} from "@dhis2/ui";
import {
  Page,
  Panel,
  WorkflowHeading,
  Actions,
  BackButton,
  PreviewTable,
  StatusTag,
  MissingSchool,
} from "../components/InspectionLayout";
import { useSchoolPreview } from "../preview/PreviewContext";
import { useFormGate } from "../hooks/useFormGate";
import { previousRecommendations, newRecommendations } from "../preview/data";
import classes from "../App.module.css";

export function PreviousRecommendationsPage() {
  const { school, draft, update } = useSchoolPreview();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(0);
  if (!school) return <MissingSchool />;
  const base = "/schools/" + school.id;
  const recommendation = previousRecommendations[selected];
  const status = draft.statuses[recommendation.id] ?? recommendation.status;
  return (
    <Page size="narrow">
      <WorkflowHeading
        title="Previous recommendations"
        school={school}
        draft={draft}
        active="previous"
      />
      {!school.date ? (
        <NoticeBox title="No previous recommendations">
          This school has no previous inspection. Continue to the inspection
          form.
        </NoticeBox>
      ) : (
        <>
          <NoticeBox title="Recommendations from the latest inspection">
            <span className={classes.developerNote}>
              Preview the two statuses below. Status changes are examples only
              and are not saved.
            </span>
          </NoticeBox>
          <Panel
            title="Last inspection"
            action={
              <span className={classes.muted}>
                {school.date} · {school.type}
              </span>
            }
          >
            <dl className={classes.summaryList}>
              <div>
                <dt>Inspector</dt>
                <dd>Example inspector</dd>
              </div>
              <div>
                <dt>Recommendations</dt>
                <dd>3 recommendations from the latest visit</dd>
              </div>
            </dl>
            <div>
              <Button small onClick={() => navigate(base + "/report")}>
                Show all answers from last inspection
              </Button>
            </div>
          </Panel>
          <Panel title="Previous recommendations (3)">
            <ol className={classes.recommendations}>
              {previousRecommendations.map((item, index) => (
                <li key={item.id}>
                  <button
                    className={
                      classes.recommendationRow +
                      (index === selected
                        ? " " + classes.selectedRecommendation
                        : "")
                    }
                    onClick={() => setSelected(index)}
                    aria-pressed={index === selected}
                  >
                    <span>{index + 1}.</span>
                    <span className={classes.cellStack}>
                      {item.text}
                      <span className={classes.muted}>From {school.date}</span>
                    </span>
                    <StatusTag
                      status={draft.statuses[item.id] ?? item.status}
                    />
                  </button>
                </li>
              ))}
            </ol>
          </Panel>
          <div className={classes.actions}>
            <h2>Recommendation {selected + 1} of 3</h2>
            <span className={classes.developerNote}>Preview only</span>
          </div>
          <Panel title={recommendation.text}>
            <fieldset className={classes.radioField}>
              <legend>Status</legend>
              <div className={classes.radioRow}>
                {["NOT STARTED", "DONE"].map((value) => (
                  <Radio
                    key={value}
                    name="recommendation-status"
                    value={value}
                    label={value === "DONE" ? "Done" : "Not started"}
                    checked={status === value}
                    onChange={() =>
                      update({
                        statuses: {
                          ...draft.statuses,
                          [recommendation.id]: value,
                        },
                      })
                    }
                  />
                ))}
              </div>
            </fieldset>
            <p className={classes.developerNote}>
              Saving status changes to the original inspection will be enabled
              in a later iteration.
            </p>
          </Panel>
        </>
      )}
      <Actions
        back={
          <BackButton
            onClick={() =>
              selected > 0 && school.date
                ? setSelected(selected - 1)
                : navigate(base + "/inspect")
            }
          >
            Back
          </BackButton>
        }
      >
        {school.date && selected < 2 && (
          <Button onClick={() => setSelected(selected + 1)}>
            Next recommendation
          </Button>
        )}
        <Button primary onClick={() => navigate(base + "/inspect/form")}>
          Continue to inspection form
        </Button>
      </Actions>
    </Page>
  );
}

export function RecommendationsPage() {
  const { school, draft } = useSchoolPreview();
  const navigate = useNavigate();
  const [text, setText] = useState("");
  const gate = useFormGate(school);
  if (!school) return <MissingSchool />;
  // No inspection in progress (submitted, or the page was reloaded).
  if (!gate.hasDraft) return <Navigate to={gate.schoolPath} replace />;
  // Typing the address must not skip an incomplete form.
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
      <Panel title="Add a recommendation">
        <TextAreaField
          label="What should be improved"
          name="recommendation"
          value={text}
          onChange={({ value }) => setText(value)}
          placeholder="Describe the improvement"
          rows={3}
        />
        <div>
          <Button disabled icon={<IconAdd24 />}>
            Add recommendation
          </Button>
        </div>
        <p className={classes.developerNote}>
          Adding, editing and removing recommendations will be enabled in a
          later iteration. The list below is example content.
        </p>
      </Panel>
      <div className={classes.stack}>
        <h2>
          This inspection{" "}
          <span className={classes.developerNote}>(2 examples)</span>
        </h2>
        <PreviewTable
          label="New recommendations"
          columns={[
            { key: "text", label: "What" },
            { key: "status", label: "Status", width: "160px" },
            {
              key: "actions",
              label: "Actions",
              align: "right",
              width: "180px",
            },
          ]}
          rows={newRecommendations.map((item) => ({
            id: item.id,
            text: item.text,
            status: <StatusTag status={item.status} />,
            actions: (
              <div className={classes.inline}>
                <Button small disabled icon={<IconEdit16 />}>
                  Edit
                </Button>
                <Button small disabled icon={<IconDelete16 />}>
                  Remove
                </Button>
              </div>
            ),
          }))}
        />
      </div>
      <Actions
        back={
          <BackButton
            onClick={() => navigate(base + "/inspect/form?section=resources")}
          >
            Back to inspection form
          </BackButton>
        }
      >
        <Button primary onClick={() => navigate(base + "/review")}>
          Review inspection
        </Button>
      </Actions>
    </Page>
  );
}

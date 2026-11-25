import React, { useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import {
  Button,
  CircularLoader,
  IconCheckmark16,
  InputField,
  Menu,
  MenuItem,
  NoticeBox,
  Radio,
  SingleSelectField,
  SingleSelectOption,
} from "@dhis2/ui";
import {
  Page,
  Panel,
  WorkflowHeading,
  Actions,
  BackButton,
  MissingSchool,
} from "../components/InspectionLayout";
import { DraftControls } from "../components/DraftControls";
import { usePreview, useSchoolPreview } from "../preview/PreviewContext";
import { useSchoolHistory } from "../hooks/useSchoolHistory";
import { useSchoolCensus } from "../hooks/useSchoolCensus";
import { useInspectionForm } from "../hooks/InspectionFormProvider";
import { censusLabel } from "../utils/census";
import { answerWarnings } from "../utils/warnings";
import {
  applyAnswer,
  answerProblem,
  doneCount,
  formatAnswer,
  isAnswered,
  missingInSection,
  visibleFields,
} from "../utils/form";
import classes from "../App.module.css";

// reference: what is known from before ("Last time: Yes · School records
// 2025: Yes"), shown above the answer. warnings: [{ level, text }] about the
// answer, shown under it while there is no error.
function PreviewField({ field, value, reference, error, warnings, onChange }) {
  return (
    <div className={classes.formField}>
      {reference && (
        <span className={classes.previousValue}>{reference}</span>
      )}
      {field.kind === "boolean" ? (
        <fieldset className={classes.radioField}>
          <legend>{field.label}</legend>
          <div className={classes.radioRow}>
            {[
              ["true", "Yes"],
              ["false", "No"],
            ].map(([answer, label]) => (
              <Radio
                key={answer}
                name={field.id}
                label={label}
                value={answer}
                checked={value === answer}
                onChange={() => onChange(answer)}
              />
            ))}
            {value && (
              <button
                type="button"
                className={classes.textButton}
                onClick={() => onChange("")}
              >
                Clear
              </button>
            )}
          </div>
          {error && (
            <span className={classes.fieldError} role="alert">
              {error}
            </span>
          )}
        </fieldset>
      ) : field.kind === "choice" ? (
        <SingleSelectField
          label={field.label}
          selected={value}
          onChange={({ selected }) => onChange(selected)}
          placeholder="Select an answer"
          // Same width as the number inputs, so the dropdown stays clear of
          // the "Last time" chip on the right.
          inputWidth="280px"
          error={Boolean(error)}
          validationText={error}
          clearable
        >
          {field.options.map((option) => (
            <SingleSelectOption
              key={option.code}
              value={option.code}
              label={option.label}
            />
          ))}
        </SingleSelectField>
      ) : field.kind === "text" ? (
        <InputField
          label={field.label}
          name={field.id}
          value={value}
          onChange={({ value: answer }) => onChange(answer)}
        />
      ) : (
        <InputField
          label={field.label}
          name={field.id}
          type="number"
          value={value}
          onChange={({ value: answer }) => onChange(answer)}
          error={Boolean(error)}
          validationText={error}
          placeholder="Enter a number"
          inputWidth="280px"
          min="0"
          step={field.integer ? "1" : "any"}
        />
      )}
      {!error && warnings.length > 0 && (
        <div className={classes.fieldWarnings} role="status">
          {warnings.map((item) => (
            <span
              key={item.text}
              className={
                item.level === "warning" ? classes.fieldWarning : classes.muted
              }
            >
              {item.text}
            </span>
          ))}
          {warnings.some((item) => item.level === "warning") && (
            <span className={classes.muted}>
              Check the answer. If it is right, you can continue.
            </span>
          )}
        </div>
      )}
    </div>
  );
}

export function InspectionPage() {
  const { school, draft, update } = useSchoolPreview();
  const { loaded: draftsLoaded } = usePreview();
  const { form, loading, error, refetch } = useInspectionForm();
  const isFollowUp = draft?.type === "Follow-up";
  // The last inspection, in both types: answers are checked against it.
  const { entries } = useSchoolHistory(school?.id);
  const previousValues = entries[0]?.values ?? {};
  const { census } = useSchoolCensus(school?.id);
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const [triedToGoOn, setShowErrors] = useState(false);
  const showErrors = triedToGoOn || Boolean(location.state?.showErrors);

  if (!school) return <MissingSchool />;
  if (loading || !draftsLoaded) {
    return (
      <Page>
        <CircularLoader />
      </Page>
    );
  }
  if (!form) {
    return (
      <Page>
        <NoticeBox error title="Could not load the inspection form">
          {error?.message}
          <div>
            <Button small onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        </NoticeBox>
      </Page>
    );
  }
  const { sections } = form;
  const index = Math.max(
    0,
    sections.findIndex((item) => item.id === params.get("section")),
  );
  const section = sections[index];
  const base = "/schools/" + school.id;
  const selectSection = (next) => {
    setParams({ section: sections[next].id });
    document.getElementById("form-section")?.scrollIntoView({ block: "start" });
  };
  
  const goTo = (target) => {
    const blocked =
      target > index
        ? sections.findIndex(
            (item, itemIndex) =>
              itemIndex < target &&
              missingInSection(item, draft.answers).length > 0,
          )
        : -1;
    if (blocked === -1) {
      setShowErrors(false);
      return target < sections.length
        ? selectSection(target)
        : navigate(base + "/inspect/recommendations");
    }

    setShowErrors(true);
    if (blocked !== index) return selectSection(blocked);
    document.getElementById("form-section")?.scrollIntoView({ block: "start" });
  };
  const missingIds = new Set(
    showErrors ? missingInSection(section, draft.answers).map((f) => f.id) : [],
  );
  return (
    <Page>
      <WorkflowHeading
        title="Inspection form"
        school={school}
        draft={draft}
        active="form"
      />
      <div className={classes.formLayout}>
        <nav className={classes.sectionNav} aria-label="Form sections">
          <p>Sections</p>
          <Menu>
            {sections.map((item, itemIndex) => {
              const current = index === itemIndex;
              const answered = doneCount(item, draft.answers);
              // "Done" only once the section is complete and the inspector
              // has moved on.
              const done = !current && answered === item.fields.length;
              const label = itemIndex + 1 + ". " + item.label;
              return (
                <MenuItem
                  key={item.id}
                  active={current}
                  className={current ? classes.activeSection : undefined}
                  label={label}
                  ariaLabel={
                    label +
                    (done
                      ? ", done"
                      : ", " + answered + " of " + item.fields.length) +
                    (current ? ", current section" : "")
                  }
                  suffix={
                    done ? (
                      <span className={classes.sectionDone}>
                        <IconCheckmark16 /> Done
                      </span>
                    ) : (
                      <span className={classes.muted}>
                        {answered} of {item.fields.length}
                      </span>
                    )
                  }
                  onClick={() => goTo(itemIndex)}
                />
              );
            })}
          </Menu>
        </nav>
        <div className={classes.sectionContent} id="form-section">
          {missingIds.size > 0 && (
            <NoticeBox
              error
              title={
                missingIds.size === 1
                  ? "1 question needs your attention"
                  : missingIds.size + " questions need your attention"
              }
            >
              Answer or correct the questions marked in red before you
              continue.
            </NoticeBox>
          )}
          <Panel
            title={index + 1 + ". " + section.label}
            action={
              <span className={classes.muted}>
                Section {index + 1} of {sections.length}
              </span>
            }
          >
            <div className={classes.fields}>
              {visibleFields(section, draft.answers).map((field) => (
                <PreviewField
                  key={field.id}
                  field={field}
                  reference={[
                    isFollowUp && school.date
                      ? "Last time: " +
                        formatAnswer(field, previousValues[field.id])
                      : null,
                    census[field.id] ? censusLabel(field, census[field.id]) : null,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  value={draft.answers[field.id] ?? ""}
                  warnings={answerWarnings(field, draft.answers[field.id], {
                    previous: previousValues[field.id],
                    census: census[field.id],
                  })}
                  error={
                    // A wrong answer (500 classrooms) is shown at once; a
                    // missing one only when the inspector tries to go on.
                    missingIds.has(field.id) ||
                    isAnswered(draft.answers[field.id])
                      ? answerProblem(
                          field,
                          draft.answers[field.id],
                          draft.answers,
                        )
                      : ""
                  }
                  onChange={(value) =>
                    update({
                      answers: applyAnswer(
                        sections,
                        draft.answers,
                        field.id,
                        value,
                      ),
                    })
                  }
                />
              ))}
            </div>
          </Panel>
          <Actions
            back={
              <BackButton
                onClick={() =>
                  index > 0
                    ? goTo(index - 1)
                    : navigate(
                        base +
                          "/inspect" +
                          (draft.type === "Follow-up" || school.openRecommendations > 0
                            ? "/previous"
                            : ""),
                      )
                }
              >
                {index > 0 ? "Back to " + sections[index - 1].label : "Back"}
              </BackButton>
            }
          >
            <DraftControls school={school} />
            <Button
              primary
              onClick={() => goTo(index + 1)}
            >
              {index < sections.length - 1
                ? "Continue to " + sections[index + 1].label
                : "Continue to recommendations"}
            </Button>
          </Actions>
        </div>
      </div>
    </Page>
  );
}

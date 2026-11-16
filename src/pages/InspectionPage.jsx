import React from "react";
import { useNavigate, useSearchParams } from "react-router";
import {
  Button,
  CircularLoader,
  IconCheckmark16,
  InputField,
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
import { useSchoolPreview } from "../preview/PreviewContext";
import { useSchoolHistory } from "../hooks/useSchoolHistory";
import { useInspectionForm } from "../hooks/InspectionFormProvider";
import {
  applyAnswer,
  doneCount,
  formatAnswer,
  visibleFields,
} from "../utils/form";
import classes from "../App.module.css";

function PreviewField({ field, value, previous, onChange }) {
  return (
    <div className={classes.formField}>
      {previous && (
        <span className={classes.previousValue}>Last time: {previous}</span>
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
        </fieldset>
      ) : field.kind === "choice" ? (
        <SingleSelectField
          label={field.label}
          selected={value}
          onChange={({ selected }) => onChange(selected)}
          placeholder="Select an answer"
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
          placeholder="Enter a number"
          inputWidth="280px"
          min="0"
          step={field.integer ? "1" : "any"}
        />
      )}
    </div>
  );
}

export function InspectionPage() {
  const { school, draft, update } = useSchoolPreview();
  const { form, loading, error, refetch } = useInspectionForm();
  const { entries } = useSchoolHistory(school?.id);
  const previousValues = entries[0]?.values ?? {};
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  if (!school) return <MissingSchool />;
  if (loading) {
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
          {sections.map((item, itemIndex) => (
            <button
              key={item.id}
              className={index === itemIndex ? classes.activeSection : ""}
              aria-current={index === itemIndex ? "step" : undefined}
              onClick={() => selectSection(itemIndex)}
            >
              <span>
                {itemIndex + 1}. {item.label}
              </span>
              {/* "Done" only once the section is complete and the inspector has moved on */}
              {itemIndex !== index &&
              doneCount(item, draft.answers) === item.fields.length ? (
                <span className={classes.sectionDone}>
                  <IconCheckmark16 /> Done
                </span>
              ) : (
                <span className={classes.muted}>
                  {doneCount(item, draft.answers)} of {item.fields.length}
                </span>
              )}
            </button>
          ))}
        </nav>
        <div className={classes.sectionContent} id="form-section">
          <Panel
            title={index + 1 + ". " + section.label}
            action={
              <span className={classes.muted}>
                Section {index + 1} of {sections.length}
              </span>
            }
          >
            <p className={classes.developerNote}>
              Example fields · All answers are optional. Validation and live
              questions come in a later iteration.
            </p>
            <div className={classes.fields}>
              {visibleFields(section, draft.answers).map((field) => (
                <PreviewField
                  key={field.id}
                  field={field}
                  previous={
                    school.date
                      ? formatAnswer(field, previousValues[field.id])
                      : null
                  }
                  value={draft.answers[field.id] ?? ""}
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
                    ? selectSection(index - 1)
                    : navigate(
                        base +
                          "/inspect" +
                          (draft.type === "Follow-up" ? "/previous" : ""),
                      )
                }
              >
                {index > 0 ? "Back to " + sections[index - 1].label : "Back"}
              </BackButton>
            }
          >
            <Button
              primary
              onClick={() =>
                index < sections.length - 1
                  ? selectSection(index + 1)
                  : navigate(base + "/inspect/recommendations")
              }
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

import React from "react";
import { NoticeBox, Tag } from "@dhis2/ui";
import {
  answerText,
  isKnownAnswer,
  needsFollowUp,
  pointsToFollowUp,
} from "../utils/form";
import {
  formatDate,
  isOpenRecommendation,
  summariseRecommendations,
} from "../utils/inspection";
import classes from "../App.module.css";
import styles from "./InspectionDetails.module.css";

// What was recorded at one inspection: used for the latest inspection on the
// school page and for the report of any earlier inspection.
// entry = one inspection (see toHistoryEntry), form = see buildForm.

const STATUS_WORDS = {
  NOT_STARTED: "Not started",
  PARTLY_DONE: "Partly done",
  DONE: "Done",
};

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// One line of facts above the answers. `children` = an optional button.
export function InspectionSummary({ entry, children }) {
  const { total, parts } = summariseRecommendations(entry.recommendations);
  return (
    <div className={classes.summary}>
      <div>
        <span className={classes.muted}>Date</span>
        <p>
          {entry.date} · {entry.ago}
        </p>
      </div>
      <div>
        <span className={classes.muted}>Type</span>
        <p>{entry.type ?? "Not recorded"}</p>
      </div>
      <div>
        <span className={classes.muted}>Inspector</span>
        <p>{entry.inspector ?? "Not recorded"}</p>
      </div>
      <div>
        <span className={classes.muted}>Recommendations</span>
        <p>{total ? parts.join(" · ") : "None"}</p>
      </div>
      {!entry.completed && <Tag>Not completed</Tag>}
      {children}
    </div>
  );
}

function Answer({ field, value }) {
  const text = answerText(field, value);
  return (
    <div className={styles.answer}>
      <dt>{field.label}</dt>
      <dd>
        {text === null ? (
          <span className={classes.muted}>Not answered</span>
        ) : needsFollowUp(field, value) ? (
          <Tag negative>{text}</Tag>
        ) : isKnownAnswer(field, value) ? (
          text
        ) : (
          // Recorded outside this app: show it, and say that it is odd.
          <>
            {text} <span className={classes.muted}>(not a valid answer)</span>
          </>
        )}
      </dd>
    </div>
  );
}

function PointsNotice({ entry, form }) {
  const fields = form.sections.flatMap((section) => section.fields);
  const unanswered = fields.filter(
    (field) => answerText(field, entry.answers[field.id]) === null,
  ).length;
  const notAnswered = unanswered
    ? " " +
      count(unanswered, "question was", "questions were") +
      " not answered."
    : "";
  // The same points the planner counts for "Follow-up due": answers that need
  // another look, and recommendations that are not done.
  const points = pointsToFollowUp(form, entry.answers);
  const open = entry.recommendations.filter(isOpenRecommendation);
  const total = points.length + open.length;

  if (unanswered === fields.length && !total) {
    return <NoticeBox title="No answers were recorded for this inspection" />;
  }
  if (!total) {
    return (
      <NoticeBox valid title="Nothing to follow up">
        No facility is missing, no condition is rated below Good and no
        recommendation is open.
        {notAnswered}
      </NoticeBox>
    );
  }
  return (
    <NoticeBox
      warning
      title={count(total, "point", "points") + " to follow up"}
    >
      <ul className={styles.points}>
        {points.map((point) => (
          <li key={point.id}>
            {point.label}: <strong>{point.answer}</strong>
          </li>
        ))}
        {open.map((item) => (
          <li key={item.id}>
            Recommendation: <strong>{item.text}</strong>
          </li>
        ))}
      </ul>
      {notAnswered}
    </NoticeBox>
  );
}

export function InspectionDetails({ entry, form }) {
  if (!form) return null;
  return (
    <div className={styles.details}>
      <PointsNotice entry={entry} form={form} />
      <div className={styles.sections}>
        {form.sections.map((section) => (
          <section key={section.id}>
            <h3>{section.label}</h3>
            <dl>
              {section.fields.map((field) => (
                <Answer
                  key={field.id}
                  field={field}
                  value={entry.answers[field.id]}
                />
              ))}
            </dl>
          </section>
        ))}
      </div>
      <section>
        <h3>Recommendations</h3>
        {entry.recommendations.length ? (
          <ul className={classes.recommendations}>
            {entry.recommendations.map((item) => (
              <li className={classes.staticRecommendation} key={item.id}>
                <span>{item.text}</span>
                <Tag positive={item.status === "DONE"}>
                  {STATUS_WORDS[item.status] ?? item.status}
                </Tag>
              </li>
            ))}
          </ul>
        ) : (
          <p className={classes.muted}>
            No recommendations were recorded for this inspection.
          </p>
        )}
      </section>
      {entry.comments.length > 0 && (
        <section>
          <h3>Comments</h3>
          <ul className={styles.comments}>
            {entry.comments.map((comment, index) => (
              <li key={comment.id ?? index}>
                {comment.text}
                <span className={classes.muted}>
                  {[
                    comment.author,
                    comment.storedAt && formatDate(comment.storedAt),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

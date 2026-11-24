import React from "react";
import {
  Checkbox,
  Chip,
  IconArrowDown16,
  IconArrowDown24,
  IconArrowUp16,
  IconArrowUp24,
  IconCalendar16,
  IconCheckmarkCircle16,
  IconClockHistory16,
  IconCross16,
  IconFlag24,
  IconQuestion16,
  IconStarFilled16,
  IconSubtract16,
  IconThumbDown16,
  IconThumbUp16,
  IconWarning16,
} from "@dhis2/ui";
import { FILTERS } from "../utils/assessment";
import { StatusTag } from "./InspectionLayout";
import { DONE, isOpenRecommendation } from "../utils/recommendations";
import classes from "../App.module.css";

// Icons by condition rating code (1 Inadequate … 4 Outstanding).
const CONDITION_ICONS = {
  1: [IconThumbDown16, "bad"],
  2: [IconWarning16, "warn"],
  3: [IconThumbUp16, "good"],
  4: [IconStarFilled16, "good"],
};

const CHANGE_TONES = {
  better: "good",
  worse: "bad",
  neutral: "neutral",
  same: "neutral",
  none: "neutral",
};

function changeIcon(item) {
  if (item.direction === "better") return IconArrowUp16;
  if (item.direction === "worse") return IconArrowDown16;
  if (item.direction === "neutral") {
    return item.text.startsWith("-") ? IconArrowDown16 : IconArrowUp16;
  }
  return item.direction === "none" ? IconQuestion16 : IconSubtract16;
}

// Summary

function SummaryCard({ icon: Icon, title, value, note, tone }) {
  return (
    <div className={classes.reportSummaryCard} data-tone={tone}>
      <span className={classes.reportSummaryTitle}>
        <Icon />
        {title}
      </span>
      <strong className={classes.reportSummaryValue}>{value}</strong>
      <span className={classes.muted}>{note}</span>
    </div>
  );
}

export function SummaryCards({ assessment, hasPrevious, recommendations }) {
  const open = recommendations.filter(isOpenRecommendation).length;
  const resolved = recommendations.length - open;
  const comparison = (value) =>
    hasPrevious
      ? [value, "Since last inspection"]
      : ["—", "No previous inspection"];
  const [improved, improvedNote] = comparison(assessment.improvements);
  const [worsened, worsenedNote] = comparison(assessment.deteriorations);
  return (
    <div className={classes.reportSummary}>
      <SummaryCard
        icon={IconArrowUp24}
        title="Improvements"
        value={improved}
        note={improvedNote}
        tone="good"
      />
      <SummaryCard
        icon={IconArrowDown24}
        title="Deteriorations"
        value={worsened}
        note={worsenedNote}
        tone="bad"
      />
      <SummaryCard
        icon={IconFlag24}
        title="Recommendations"
        value={open + " open"}
        note={resolved + " of " + recommendations.length + " resolved"}
        tone={open ? "warn" : "neutral"}
      />
    </div>
  );
}

// Toolbar

export function FindingsToolbar({
  title,
  previous,
  recordYears,
  showComparison,
  onShowComparison,
  filter,
  onFilter,
  counts,
}) {
  return (
    <div className={classes.reportToolbar}>
      <div className={classes.reportToolbarRow}>
        <div>
          <h2>{title}</h2>
          {previous && (
            <p className={classes.muted}>Previous inspection: {previous.date}</p>
          )}
          {recordYears.length > 0 && (
            <p className={classes.muted}>
              Annual baseline: School records {recordYears.join(", ")}
            </p>
          )}
        </div>
        <Checkbox
          label="Show comparisons"
          checked={showComparison}
          onChange={({ checked }) => onShowComparison(checked)}
        />
      </div>
      <div
        className={classes.chips}
        role="group"
        aria-label="Filter findings"
      >
        {FILTERS.map((item) => (
          <Chip
            key={item.id}
            selected={filter === item.id}
            onClick={() => onFilter(item.id)}
          >
            {item.label + " (" + counts[item.id] + ")"}
          </Chip>
        ))}
      </div>
    </div>
  );
}

// Cards

function Line({ icon: Icon, tone = "neutral", children }) {
  return (
    <span className={classes.assessLine} data-tone={tone}>
      <Icon aria-hidden="true" />
      {children}
    </span>
  );
}

function Condition({ card }) {
  const condition = card.current.condition;
  if (!condition) return null;
  if (!condition.applicable) {
    return (
      <Line icon={IconSubtract16}>
        <span className={classes.muted}>Condition not applicable</span>
      </Line>
    );
  }
  if (!condition.label) {
    return (
      <Line icon={IconQuestion16}>
        <span className={classes.muted}>Condition not answered</span>
      </Line>
    );
  }
  const [Icon, tone] = CONDITION_ICONS[condition.value] ?? [null, "neutral"];
  return (
    <Line icon={Icon ?? IconSubtract16} tone={tone}>
      {condition.label}
    </Line>
  );
}

function Changes({ card }) {
  return card.changes.map((item) => {
    const Icon = changeIcon(item);
    return (
      <Line
        key={item.dimension}
        icon={Icon}
        tone={CHANGE_TONES[item.direction]}
      >
        {item.text}
      </Line>
    );
  });
}

function Bar({ label, value, percent, muted }) {
  return (
    <div className={classes.assessBar} data-muted={muted ? "true" : undefined}>
      <span className={classes.assessBarText}>
        <span>{label}</span>
        <span>{percent === null ? "—" : percent + "%"}</span>
      </span>
      <span
        className={classes.assessBarTrack}
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent ?? undefined}
        aria-valuetext={value}
      >
        <span style={{ width: (percent ?? 0) + "%" }} />
      </span>
    </div>
  );
}

function Current({ card }) {
  const { variant, current } = card;
  if (!current.answered) {
    return <span className={classes.muted}>Not answered</span>;
  }
  if (variant === "ratio") {
    return (
      <>
        <strong className={classes.assessValue}>{current.display}</strong>
        {current.valid && (
          <span className={classes.muted}>
            {current.percent}% {card.subtitle?.toLowerCase()}
          </span>
        )}
      </>
    );
  }
  if (variant === "category" && card.kind === "boolean") {
    const available = current.display === "Available";
    return (
      <strong
        className={classes.assessValue}
        data-tone={available ? "good" : "bad"}
      >
        {available ? (
          <IconCheckmarkCircle16 aria-hidden="true" />
        ) : (
          <IconCross16 aria-hidden="true" />
        )}{" "}
        {current.display}
      </strong>
    );
  }
  return <strong className={classes.assessValue}>{current.display}</strong>;
}

export function AssessmentCard({ card, showComparison, recordYears }) {
  const ratio = card.variant === "ratio";
  const hasRecords = recordYears.length > 0;
  return (
    <article
      className={classes.assessCard + (ratio ? " " + classes.assessWide : "")}
      data-attention={card.attention ? "true" : undefined}
    >
      <h3 className={classes.assessTitle}>{card.title}</h3>
      <div className={classes.assessCurrent}>
        <Current card={card} />
      </div>
      {ratio && card.current.valid && (
        <>
          <Bar
            label="Current inspection"
            value={card.current.display}
            percent={card.current.percent}
          />
          {showComparison && card.previous?.valid && (
            <Bar
              muted
              label={"Previous inspection · " + card.previous.display}
              value={card.previous.display}
              percent={card.previous.percent}
            />
          )}
        </>
      )}
      <Condition card={card} />
      {showComparison && <Changes card={card} />}
      {showComparison && (
        <div className={classes.assessHistory}>
          <span className={classes.assessHistoryRow}>
            <span>
              <IconClockHistory16 aria-hidden="true" /> Previous inspection
            </span>
            <span>
              {card.previousSummary ??
                (card.previous ? "No comparison available" : "None")}
            </span>
          </span>
          {hasRecords && (
            <span className={classes.assessHistoryRow}>
              <span>
                <IconCalendar16 aria-hidden="true" /> School records{" "}
                {recordYears.join(", ")}
              </span>
              <span>{card.record?.display ?? "No data"}</span>
            </span>
          )}
        </div>
      )}
    </article>
  );
}

export function AssessmentGrid({ cards, showComparison, recordYears }) {
  if (cards.length === 0) {
    return <p className={classes.muted}>No findings match this filter.</p>;
  }
  return (
    <div className={classes.assessGrid}>
      {cards.map((card) => (
        <AssessmentCard
          key={card.id}
          card={card}
          showComparison={showComparison}
          recordYears={recordYears}
        />
      ))}
    </div>
  );
}

// Recommendations

export function RecommendationsPanel({ recommendations, full = false, onOpen }) {
  const total = recommendations.length;
  const resolved = recommendations.filter(
    (item) => item.status === DONE,
  ).length;
  const open = total - resolved;
  const shown = full ? recommendations : recommendations.slice(0, 3);
  return (
    <section className={classes.panel}>
      <div className={classes.panelHeading}>
        <h2>Recommendations</h2>
        {!full && total > shown.length && (
          <button type="button" className={classes.linkButton} onClick={onOpen}>
            Show all {total}
          </button>
        )}
      </div>
      {total === 0 ? (
        <p className={classes.muted}>No recommendations from this inspection.</p>
      ) : (
        <>
          <p>
            <strong>{open} open</strong> · {resolved} resolved
          </p>
          <span
            className={classes.assessBarTrack}
            role="progressbar"
            aria-label="Recommendations resolved"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={resolved}
          >
            <span style={{ width: percentOf(resolved, total) + "%" }} />
          </span>
          <ul className={classes.recommendations}>
            {shown.map((item) => (
              <li className={classes.staticRecommendation} key={item.id}>
                <span className={classes.cellStack}>
                  {item.text}
                  {item.occurredAt && (
                    <span className={classes.muted}>
                      Created {item.occurredAt.slice(0, 10)}
                    </span>
                  )}
                </span>
                <StatusTag status={item.status} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

const percentOf = (part, total) => Math.round((part / total) * 100);

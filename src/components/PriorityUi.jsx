import React from "react";
import { useLocation, useNavigate } from "react-router";
import { SingleSelectField, SingleSelectOption, Tab, TabBar, Tag } from "@dhis2/ui";
import { usePlans } from "../hooks/PlansProvider";
import { groupPlans } from "../utils/plans";
import classes from "../App.module.css";
import styles from "./PriorityUi.module.css";

// Colour is never the only cue: every tag and dot also carries the word.
export function PriorityTag({ level }) {
  return (
    <Tag
      negative={level === "High"}
      neutral={level === "Low"}
      // "No data" and "Medium" keep the plain grey tag; the word says which
    >
      {level}
    </Tag>
  );
}

// Level plus the strongest reason; the rest are in the tooltip and on the map panel.
export function PriorityCell({ priority }) {
  const [first, ...rest] = priority.reasons;
  return (
    <div className={classes.cellStack}>
      <span>
        <PriorityTag level={priority.level} />
      </span>
      <span
        className={classes.muted}
        title={priority.reasons.map((reason) => reason.text).join("\n")}
      >
        {first ? first.text : "Inspected recently"}
        {rest.length > 0 && ` +${rest.length} more`}
      </span>
    </div>
  );
}

export function PrioritySummary({ schools }) {
  const count = (level) =>
    schools.filter((school) => school.priority.level === level).length;
  return (
    <p className={styles.summary} aria-label="Schools by priority">
      <span>
        <b>{count("High")}</b> High
      </span>
      <span>
        <b>{count("Medium")}</b> Medium
      </span>
      <span>
        <b>{count("Low")}</b> Low
      </span>
      <span>
        <b>{count("No data")}</b> No data
      </span>
    </p>
  );
}

// "School list / Map / Inspection plan", shared by the three pages.
export function PlannerTabs() {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { plans } = usePlans();
  const upcoming = groupPlans(plans).upcoming.length;
  const tabs = [
    { path: "/", label: "School list" },
    { path: "/map", label: "Map" },
    { path: "/plan", label: `Inspection plan (${upcoming})` },
  ];
  return (
    <TabBar>
      {tabs.map((tab) => (
        <Tab
          key={tab.path}
          selected={pathname === tab.path}
          onClick={() => navigate(tab.path)}
        >
          {tab.label}
        </Tab>
      ))}
    </TabBar>
  );
}

// A school's parent org unit is its district (shown under the school name).
// Pass the schools that are still in play (e.g. already narrowed to one area),
// so every option has at least one school. Hidden if there is only one district.
export function DistrictFilter({ schools, value, onChange }) {
  const counts = new Map();
  for (const school of schools) {
    if (school.path) counts.set(school.path, (counts.get(school.path) ?? 0) + 1);
  }
  if (counts.size < 2) return null;
  const names = [...counts.keys()].sort((a, b) => a.localeCompare(b));
  return (
    <SingleSelectField
      label="District"
      filterable
      noMatchText="No district found"
      selected={counts.has(value) ? value : "all"}
      onChange={({ selected }) => onChange(selected)}
    >
      <SingleSelectOption value="all" label={`All districts (${schools.length})`} />
      {names.map((name) => (
        <SingleSelectOption
          key={name}
          value={name}
          label={`${name} (${counts.get(name)})`}
        />
      ))}
    </SingleSelectField>
  );
}

// Used by the list and the map so both filter the same way.
export const matchesFilters = (
  school,
  { query, priority, areaId, district = "all" },
) =>
  (school.name.toLowerCase().includes(query) ||
    school.code.toLowerCase().includes(query)) &&
  (priority === "any" || school.priority.level === priority) &&
  (areaId === "all" || school.areaId === areaId) &&
  (district === "all" || school.path === district);

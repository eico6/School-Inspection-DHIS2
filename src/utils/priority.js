import { FOLLOW_UP_WINDOW_DAYS, daysSince } from "./inspection";

// Visit priority, from the group's sticky-note decision:
//   Important -> High:  handwashing, toilets, clean water, time since last inspection
//   Mid       -> Medium: anti-bullying, electricity, clean & secure classrooms, computer lab
//   Not important -> Low: playground, library
// A school's priority is its strongest reason (same idea as the Figma notes).
// Thresholds below are our assumptions: change them here only.

export const OVERDUE_DAYS = 365; // "not inspected in 12+ months"
const BAD_RATING = 2; // 1 = Inadequate, 2 = Needs Improvement (3 Good, 4 Outstanding)
const RATING_LABELS = { 1: "Inadequate", 2: "Needs improvement" };

export const HIGH = "High";
export const MEDIUM = "Medium";
export const LOW = "Low";
// Never inspected: we know nothing about the school, so it is not "High" (that
// would turn the map red when most schools have no inspection yet). It sorts
// right after High, so these schools are still the next to visit.
export const NO_DATA = "No data";
const RANK = { [HIGH]: 4, [NO_DATA]: 3, [MEDIUM]: 2, [LOW]: 1 };

// What to look at in the last inspection. Data element IDs: inspection-api-overview.md
const CHECKS = [
  { label: "Handwashing", tier: HIGH, available: "n9KwS4rY2HC", condition: "ie3bFiVatHT" },
  { label: "Toilets", tier: HIGH, count: "I13NTyLrHBm", condition: "IVFiIObhvFO" },
  { label: "Clean water", tier: HIGH, available: "I5QJq5pVF4N", condition: "SGbTS4E9ou3" },
  { label: "Anti-bullying policy", tier: MEDIUM, available: "nKaKsAC77ZF" },
  { label: "Electricity", tier: MEDIUM, available: "StSl5ec9ROz", condition: "MH2eDd7qWxR" },
  { label: "Classrooms", tier: MEDIUM, total: "ya5SyA5hej4", secure: "XIgpDhDC4Ol" },
  { label: "Computer lab", tier: MEDIUM, available: "Nvp4hIbXrzF", condition: "gzhjCMe7OyS" },
  { label: "Playground", tier: LOW, available: "XThfmg6f2oC", condition: "JzZfwXtdL6G" },
  { label: "Library", tier: LOW, available: "Y6DQqwTdhiZ", condition: "IAomDvMcUDr" },
];

// [{dataElement, value}] -> { [dataElement]: value }
export const valuesOf = (event) =>
  Object.fromEntries(
    (event?.dataValues ?? []).map((item) => [item.dataElement, item.value]),
  );

const answered = (value) => value !== undefined && value !== null && value !== "";

// Unanswered questions are "no data", never "No" or 0 (see inspection-api-overview.md).
function issuesFor(check, values) {
  const issues = [];
  if (check.available && values[check.available] === "false") {
    return [`${check.label}: not available`];
  }
  if (check.count && values[check.count] === "0") {
    issues.push(`${check.label}: none recorded`);
  }
  if (check.condition && answered(values[check.condition])) {
    const rating = Number(values[check.condition]);
    if (rating <= BAD_RATING) {
      issues.push(`${check.label}: ${RATING_LABELS[rating] ?? "poor condition"}`);
    }
  }
  if (check.total && answered(values[check.total]) && answered(values[check.secure])) {
    const total = Number(values[check.total]);
    const secure = Number(values[check.secure]);
    if (secure < total) issues.push(`${secure} of ${total} classrooms clean and secure`);
  }
  return issues;
}

const RATING_NAMES = { 1: "Inadequate", 2: "Needs improvement", 3: "Good", 4: "Outstanding" };

// One line per topic for the "Previous inspection" panel. Topics the inspector
// did not answer are left out (unanswered is not "No").
function findingFor(check, values) {
  if (check.available && values[check.available] === "false") {
    return { label: check.label, value: "Not available" };
  }
  if (check.total && answered(values[check.total]) && answered(values[check.secure])) {
    return {
      label: check.label,
      value: `${values[check.secure]} of ${values[check.total]} clean and secure`,
    };
  }
  if (check.condition && answered(values[check.condition])) {
    const name = RATING_NAMES[Number(values[check.condition])];
    if (name) return { label: check.label, value: name };
  }
  if (check.available && values[check.available] === "true") {
    return { label: check.label, value: "Available" };
  }
  if (check.count && answered(values[check.count])) {
    return { label: check.label, value: `${values[check.count]} recorded` };
  }
  return null;
}

// lastIso: date of the latest inspection (or null). event: that inspection with dataValues.
export function schoolPriority(lastIso, event) {
  const reasons = [];

  if (!lastIso) {
    reasons.push({ tier: NO_DATA, text: "Never inspected" });
  } else {
    const days = daysSince(lastIso);
    if (days > OVERDUE_DAYS) reasons.push({ tier: HIGH, text: "Not inspected in 12+ months" });
    else if (days > FOLLOW_UP_WINDOW_DAYS) {
      reasons.push({ tier: MEDIUM, text: "Not inspected in 6–12 months" });
    }
  }

  const values = valuesOf(event);
  for (const check of CHECKS) {
    for (const text of issuesFor(check, values)) reasons.push({ tier: check.tier, text });
  }

  reasons.sort((a, b) => RANK[b.tier] - RANK[a.tier]);
  const level = reasons.find((r) => r.tier !== LOW)?.tier ?? LOW;
  const score = reasons.reduce((sum, r) => sum + RANK[r.tier], 0);
  const findings = CHECKS.map((check) => findingFor(check, values)).filter(Boolean);
  return { level, reasons, score, findings };
}

// High -> Low, then more/heavier reasons, then the longest since the last visit.
export function byPriority(a, b) {
  return (
    RANK[b.priority.level] - RANK[a.priority.level] ||
    b.priority.score - a.priority.score ||
    (a.lastIso ?? "").localeCompare(b.lastIso ?? "") ||
    a.name.localeCompare(b.name)
  );
}

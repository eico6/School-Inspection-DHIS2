export const DUPLICATE_INSPECTION_DATE =
  "An inspection already exists for this school on this date. Please choose another date.";

export function hasInspectionOnDate(inspections, date, exceptId) {
  return Boolean(date) && (inspections ?? []).some(
    (inspection) =>
      (!exceptId || (inspection.id ?? inspection.event) !== exceptId) &&
      (inspection.iso ?? inspection.occurredAt)?.slice(0, 10) === date,
  );
}

export function hasQueuedInspectionOnDate(items, schoolId, date, exceptId) {
  return Boolean(schoolId && date) && items.some(
    (item) =>
      (!exceptId || item.id !== exceptId) &&
      item.school.id === schoolId && item.date === date,
  );
}

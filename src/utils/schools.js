import {
  valuesOf,
  daysSince,
  formatAgo,
  formatDate,
  inspectionTypeOf,
  isOpenRecommendation,
  parseRecommendations,
  suggestNextType,
} from "./inspection";
import { pointsToFollowUp } from "./form";
import { coordinatesOf } from "./location";

// The response key is "events" on DHIS2 2.41+ and "instances" on older servers.
export const eventsOf = (result) => result?.events ?? result?.instances ?? [];

// DHIS2 fills in 1 Jan 1970 when the opening date of a school is not known.
const UNKNOWN_OPENING = "1970-01-01";

const dayOf = (iso) => (iso ? iso.slice(0, 10) : null);

// Merge the schools and inspections of all assigned areas into the shape the
// pages use. `form` (see utils/form.js) tells the inspection type and the
// points to follow up; it can be null when it could not be loaded.
// data.programUnits lists the schools that can be inspected; only those are
// shown.
export function buildSchools(areas, data, form) {
  const units = new Map();
  const areaOf = new Map();
  const inspections = new Map(); // school id -> its events
  const seen = new Set();
  // Schools the program is assigned to (inspections can only be saved for
  // these); null = no list, show all, but none counts as ready to inspect.
  const assigned = data.programUnits?.organisationUnits
    ? new Set(data.programUnits.organisationUnits.map((unit) => unit.id))
    : null;

  for (let index = 0; index < areas.length; index++) {
    for (const unit of data[`schools${index}`]?.organisationUnits ?? []) {
      units.set(unit.id, unit);
      if (!areaOf.has(unit.id)) areaOf.set(unit.id, areas[index].id);
    }
    for (const event of eventsOf(data[`events${index}`])) {
      if (seen.has(event.event) || !event.occurredAt) continue; // areas can overlap
      seen.add(event.event);
      if (!inspections.has(event.orgUnit)) inspections.set(event.orgUnit, []);
      inspections.get(event.orgUnit).push(event);
    }
  }

  return [...units.values()]
    .filter((unit) => !assigned || assigned.has(unit.id))
    .map((unit) => {
      const events = (inspections.get(unit.id) ?? []).sort((a, b) =>
        a.occurredAt.localeCompare(b.occurredAt),
      );
      const latest = events[events.length - 1];
      const iso = latest?.occurredAt ?? null;
      const district = unit.parent?.displayName ?? "";
      const opened = dayOf(unit.openingDate);
      return {
        id: unit.id,
        areaId: areaOf.get(unit.id),
        name: unit.displayName,
        code: unit.code ?? "",
        path: district,
        // Where the school is: "Banjul, Region 1", plus a map position if known.
        location: [district, unit.parent?.parent?.displayName]
          .filter(Boolean)
          .join(", "),
        coordinates: coordinatesOf(unit.geometry),
        opened: opened === UNKNOWN_OPENING ? null : opened,
        closed: dayOf(unit.closedDate),
        canInspect: Boolean(assigned),
        lastIso: iso,
        date: iso ? formatDate(iso) : null,
        ago: iso ? formatAgo(daysSince(iso)) : null,
        type: latest ? inspectionTypeOf(latest, form?.typeElementId) : null,
        suggested: suggestNextType(iso),
        inspectionCount: events.length,
        // What the latest inspection left to check at a follow-up.
        points: latest ? pointsToFollowUp(form, valuesOf(latest)) : [],
        openRecommendations: latest
          ? parseRecommendations(latest.notes).filter(isOpenRecommendation)
              .length
          : 0,
        // Oldest first; used to see which planned visits have taken place.
        inspections: events.map((event) => ({
          id: event.event,
          iso: event.occurredAt,
        })),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

import {
  daysSince,
  formatAgo,
  formatDate,
  inspectionTypeOf,
  suggestNextType,
} from "./inspection";

// The response key is "events" on DHIS2 2.41+ and "instances" on older servers.
export const eventsOf = (result) => result?.events ?? result?.instances ?? [];

// Merge the schools and events of all assigned areas into the shape the
// planner UI uses (same field names as the old preview data).
export function buildSchools(areas, data, typeElementId) {
  const units = new Map();
  const latest = new Map();
  const counts = new Map();
  const areaOf = new Map();
  const seen = new Set();
  // Schools the program is assigned to; undefined = no list, show all.
  const assigned = data.programUnits?.organisationUnits
    ? new Set(data.programUnits.organisationUnits.map((unit) => unit.id))
    : null;

    for (let index = 0; index < areas.length; index++) {
      for (const unit of data[`schools${index}`]?.organisationUnits ?? []) {
        units.set(unit.id, unit);
        if (!areaOf.has(unit.id)) areaOf.set(unit.id, areas[index].id);
      }
    for (const event of eventsOf(data[`events${index}`])) {
      if (seen.has(event.event)) continue; // areas can overlap
      seen.add(event.event);
      counts.set(event.orgUnit, (counts.get(event.orgUnit) ?? 0) + 1);
      const current = latest.get(event.orgUnit);
      if (!current || event.occurredAt > current.occurredAt) {
        latest.set(event.orgUnit, event);
      }
    }
  }

  return [...units.values()]
    .filter((unit) => !assigned || assigned.has(unit.id))
    .map((unit) => {
      const event = latest.get(unit.id);
      const iso = event?.occurredAt ?? null;
      return {
        id: unit.id,
        areaId: areaOf.get(unit.id),
        name: unit.displayName,
        code: unit.code ?? "",
        path: unit.parent?.displayName ?? "",
        lastIso: iso,
        date: iso ? formatDate(iso) : null,
        ago: iso ? formatAgo(daysSince(iso)) : null,
        type: event ? inspectionTypeOf(event, typeElementId) : null,
        suggested: suggestNextType(iso),
        inspectionCount: counts.get(unit.id) ?? 0,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

// Visit priority: never inspected first, then the longest time since the last
// inspection. Ties keep alphabetical order.
export function byVisitPriority(a, b) {
  if (!a.lastIso && !b.lastIso) return a.name.localeCompare(b.name);
  if (!a.lastIso) return -1;
  if (!b.lastIso) return 1;
  return a.lastIso.localeCompare(b.lastIso) || a.name.localeCompare(b.name);
}

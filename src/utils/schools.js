import {
  valuesOf,
  daysSince,
  formatAgo,
  formatDate,
  inspectionTypeOf,
  suggestNextType,
} from "./inspection";
import { isOpenRecommendation, toRecommendation } from "./recommendations";
import { idsByCode, pointsToFollowUp } from "./form";
import { schoolPriority } from "./schoolPriority";

export const eventsOf = (result) => result?.events ?? result?.instances ?? [];

const UNKNOWN_OPENING = "1970-01-01";

const dayOf = (iso) => (iso ? iso.slice(0, 10) : null);

export function buildSchools(areas, data, form, config) {
  const units = new Map();
  const areaOf = new Map();
  const inspections = new Map();
  const seen = new Set();
  // Schools both programs are assigned to; null = no list, show all.
  const idsOf = (program) =>
    program?.organisationUnits
      ? new Set(program.organisationUnits.map((unit) => unit.id))
      : null;
  const inspectionUnits = idsOf(data.programUnits);
  const recommendationUnits = idsOf(data.recommendationUnits);
  const assigned =
    inspectionUnits && recommendationUnits
      ? new Set([...inspectionUnits].filter((id) => recommendationUnits.has(id)))
      : (inspectionUnits ?? recommendationUnits);
  const recommendations = new Map();

  for (let index = 0; index < areas.length; index++) {
    for (const unit of data[`schools${index}`]?.organisationUnits ?? []) {
      units.set(unit.id, unit);
      if (!areaOf.has(unit.id)) areaOf.set(unit.id, areas[index].id);
    }
    for (const event of eventsOf(data[`events${index}`])) {
      if (seen.has(event.event) || !event.occurredAt) continue;
      seen.add(event.event);
      if (!inspections.has(event.orgUnit)) inspections.set(event.orgUnit, []);
      inspections.get(event.orgUnit).push(event);
    }
    if (form?.recommendations) {
      for (const event of eventsOf(data[`recommendations${index}`])) {
        if (!event.occurredAt) continue;
        if (!recommendations.has(event.orgUnit)) {
          recommendations.set(event.orgUnit, []);
        }
        recommendations
          .get(event.orgUnit)
          .push(toRecommendation(event, form.recommendations));
      }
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
      const priority = schoolPriority(
        latest,
        idsByCode(form),
        config.priorityRules,
        {
          type: latest ? inspectionTypeOf(latest, form?.typeElementId) : null,
          recommendations: recommendations.get(unit.id) ?? [],
          previous: events[events.length - 2] ?? null,
        },
      );
      // Problems found and recommendations still open: what a follow-up checks.
      const followUpPoints =
        (latest ? pointsToFollowUp(form, valuesOf(latest)).length : 0) +
        (recommendations.get(unit.id) ?? []).filter(isOpenRecommendation).length;
      const district = unit.parent?.displayName ?? "";
      const opened = dayOf(unit.openingDate);
      return {
        id: unit.id,
        areaId: areaOf.get(unit.id),
        name: unit.displayName,
        code: unit.code ?? "",
        path: district,
        location: [district, unit.parent?.parent?.displayName]
          .filter(Boolean)
          .join(", "),
        opened: opened === UNKNOWN_OPENING ? null : opened,
        closed: dayOf(unit.closedDate),
        canInspect: Boolean(assigned),
        priority: priority.level,
        priorityReasons: priority.reasons,
        healthProblem: priority.healthProblem,
        lastIso: iso,
        date: iso ? formatDate(iso) : null,
        ago: iso ? formatAgo(daysSince(iso)) : null,
        type: latest ? inspectionTypeOf(latest, form?.typeElementId) : null,
        suggested: suggestNextType(iso, undefined, followUpPoints > 0),
        inspectionCount: events.length,
        points: latest ? pointsToFollowUp(form, valuesOf(latest)) : [],
        // Every recommendation of the school, newest first.
        recommendations: recommendations.get(unit.id) ?? [],
        openRecommendations: (recommendations.get(unit.id) ?? []).filter(
          isOpenRecommendation,
        ).length,
        inspections: events.map((event) => ({
          id: event.event,
          iso: event.occurredAt,
        })),
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

import { RECOMMENDATIONS_PROGRAM_ID } from "../constants";

// Recommendations are events of their own program (School Inspection
// Recommendations), one event per recommendation:
//   text        long text      what should be improved
//   status      option set     DONE or NOT_DONE
//   inspection  plain text     the UID of the inspection it came from
// The three questions are found by their type, not by UID.

export const DONE = "DONE";
export const NOT_DONE = "NOT_DONE";

export const isOpenRecommendation = (recommendation) =>
  recommendation.status !== DONE;

// A new id for a recommendation in the draft, before it has an event UID.
export const newRecommendationId = () =>
  "rec" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// program: the recommendationProgram part of FORM_QUERY.
// Returns { programId, stageId, textId, statusId, inspectionId }.
// Throws an Error with a plain message when the program is not set up.
export function buildRecommendationForm(program) {
  const stage = program?.programStages?.[0];
  const elements = (stage?.programStageDataElements ?? []).map(
    (item) => item.dataElement,
  );
  const text = elements.find((item) => item.valueType === "LONG_TEXT");
  const status = elements.find((item) => {
    const codes = item.optionSet?.options?.map((option) => option.code) ?? [];
    return codes.includes(DONE) && codes.includes(NOT_DONE);
  });
  const inspection = elements.find(
    (item) => item.valueType === "TEXT" && !item.optionSet,
  );
  if (!stage || !text || !status || !inspection) {
    throw new Error(
      "The recommendation program is not set up: it needs a long text question, a status question with the options DONE and NOT_DONE, and a plain text question for the inspection.",
    );
  }
  return {
    programId: program.id ?? RECOMMENDATIONS_PROGRAM_ID,
    stageId: stage.id,
    textId: text.id,
    statusId: status.id,
    inspectionId: inspection.id,
  };
}

// A recommendation event as the pages use it.
export function toRecommendation(event, recForm) {
  const value = (id) =>
    event.dataValues?.find((item) => item.dataElement === id)?.value;
  return {
    id: event.event,
    text: value(recForm.textId) ?? "",
    status: value(recForm.statusId) === DONE ? DONE : NOT_DONE,
    inspectionId: value(recForm.inspectionId) ?? null,
    orgUnit: event.orgUnit,
    occurredAt: event.occurredAt,
    eventStatus: event.status,
  };
}

const dataValues = (recForm, text, status, inspectionId) => [
  { dataElement: recForm.textId, value: text },
  { dataElement: recForm.statusId, value: status },
  { dataElement: recForm.inspectionId, value: inspectionId },
];

// The event of a recommendation written on this inspection.
export function newRecommendationEvent(recForm, school, draft, inspectionId, eventId, text) {
  return {
    event: eventId,
    program: recForm.programId,
    programStage: recForm.stageId,
    orgUnit: school.id,
    occurredAt: draft.date,
    status: "COMPLETED",
    dataValues: dataValues(recForm, text, NOT_DONE, inspectionId),
  };
}

// An earlier recommendation, the same event with its status changed. The whole
// event is sent again, so no answer is lost in the update.
export function updatedRecommendationEvent(recForm, recommendation, status) {
  return {
    event: recommendation.id,
    program: recForm.programId,
    programStage: recForm.stageId,
    orgUnit: recommendation.orgUnit,
    occurredAt: recommendation.occurredAt,
    status: recommendation.eventStatus ?? "COMPLETED",
    dataValues: dataValues(
      recForm,
      recommendation.text,
      status,
      recommendation.inspectionId ?? "",
    ),
  };
}

// Status wording used in the school log: "3 open", "2 done".
const STATUS_WORDS = { [NOT_DONE]: "open", [DONE]: "done" };

export function summariseRecommendations(recommendations) {
  const counts = {};
  for (const rec of recommendations) {
    counts[rec.status] = (counts[rec.status] ?? 0) + 1;
  }
  return {
    total: recommendations.length,
    parts: [NOT_DONE, DONE]
      .filter((status) => counts[status])
      .map((status) => `${counts[status]} ${STATUS_WORDS[status]}`),
  };
}

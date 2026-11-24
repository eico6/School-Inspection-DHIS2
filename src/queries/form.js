// The inspection program (stage, sections, questions) and the recommendation
// program (its three questions), from the app settings.
export const buildFormQuery = (config) => ({
  program: {
    resource: "programs",
    id: config.programId,
    params: {
      fields: [
        "id",
        "programStages[id,programStageSections[id,displayName,sortOrder,dataElements[id]],programStageDataElements[compulsory,sortOrder,dataElement[id,code,displayName,displayFormName,valueType,optionSet[id,options[code,displayName,sortOrder]]]]]",
      ],
    },
  },
  // The recommendation program: its stage and its three questions.
  recommendationProgram: {
    resource: "programs",
    id: config.recommendationsProgramId,
    params: {
      fields: [
        "id",
        "programStages[id,programStageDataElements[dataElement[id,valueType,optionSet[id,options[code]]]]]",
      ],
    },
  },
});

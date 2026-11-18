import { PROGRAM_ID, RECOMMENDATIONS_PROGRAM_ID } from "../constants";

export const FORM_QUERY = {
  program: {
    resource: "programs",
    id: PROGRAM_ID,
    params: {
      fields: [
        "id",
        "programStages[id,programStageSections[id,displayName,sortOrder,dataElements[id]],programStageDataElements[compulsory,sortOrder,dataElement[id,displayName,displayFormName,valueType,optionSet[id,options[code,displayName,sortOrder]]]]]",
      ],
    },
  },
  // The recommendation program: its stage and its three questions.
  recommendationProgram: {
    resource: "programs",
    id: RECOMMENDATIONS_PROGRAM_ID,
    params: {
      fields: [
        "id",
        "programStages[id,programStageDataElements[dataElement[id,valueType,optionSet[id,options[code]]]]]",
      ],
    },
  },
};

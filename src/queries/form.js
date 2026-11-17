import { PROGRAM_ID } from "../constants";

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
};

import { useInspectionForm } from "./InspectionFormProvider";
import { usePreview } from "../preview/PreviewContext";
import { missingAnswers } from "../utils/form";

// Can the inspector go past the inspection form (to recommendations and the
// review)? Only when every section has valid answers. `ready` is false while
// the form is loading; `firstIncomplete` is the first section to go back to.
// `hasDraft` is false when no inspection is in progress for the school (it was
// just submitted, or the page was reloaded): then there is nothing to finish
// and the inspector belongs on the school page, not in the form.
export function useFormGate(school) {
  const { form } = useInspectionForm();
  const { drafts } = usePreview();
  const answers = (school && drafts[school.id]?.answers) || {};
  const firstIncomplete = form
    ? (missingAnswers(form.sections, answers)[0]?.section ?? null)
    : null;
  return {
    hasDraft: Boolean(school && drafts[school.id]),
    schoolPath: school ? "/schools/" + school.id : "/",
    ready: Boolean(form),
    complete: Boolean(form) && !firstIncomplete,
    firstIncomplete,
    formPath: (section) =>
      school
        ? "/schools/" + school.id + "/inspect/form" +
          (section ? "?section=" + section.id : "")
        : "/inspect",
  };
}

import { useInspectionForm } from "./InspectionFormProvider";
import { usePreview } from "../preview/PreviewContext";
import { missingAnswers } from "../utils/form";

export function useFormGate(school) {
  const { form } = useInspectionForm();
  const { drafts, loaded } = usePreview();
  const answers = (school && drafts[school.id]?.answers) || {};
  const firstIncomplete = form
    ? (missingAnswers(form.sections, answers)[0]?.section ?? null)
    : null;
  return {
    loaded,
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

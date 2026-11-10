import React, { createContext, useContext, useState } from "react";
import { useParams } from "react-router";
import { useSchools } from "../hooks/SchoolsProvider";

const PreviewContext = createContext(null);
const emptyDraft = (school) => ({
  type: school.suggested,
  date: "2026-10-22",
  answers: {},
  statuses: {},
});

export function PreviewProvider({ children }) {
  const [drafts, setDrafts] = useState({});
  const [currentSchoolId, setCurrentSchoolId] = useState(null);
  function updateDraft(school, changes) {
    setCurrentSchoolId(school.id);
    setDrafts((current) => ({
      ...current,
      [school.id]: {
        ...(current[school.id] ?? emptyDraft(school)),
        ...changes,
      },
    }));
  }
  return (
    <PreviewContext.Provider
      value={{ drafts, updateDraft, currentSchoolId, setCurrentSchoolId }}
    >
      {children}
    </PreviewContext.Provider>
  );
}
export const usePreview = () => useContext(PreviewContext);
export function useSchoolPreview() {
  const { schoolId } = useParams();
  const { schools } = useSchools();
  const school = schools.find((item) => item.id === schoolId);
  const preview = usePreview();
  return {
    school,
    draft: school ? (preview.drafts[school.id] ?? emptyDraft(school)) : null,
    update: (changes) => preview.updateDraft(school, changes),
  };
}
// Moved to utils/plans.js; still exported here for the preview pages.
export { displayDate } from "../utils/plans";

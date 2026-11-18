import React, { createContext, useContext, useState } from "react";
import { useParams } from "react-router";
import { useSchools } from "../hooks/SchoolsProvider";

import { toDateString } from "../utils/plans";

const PreviewContext = createContext(null);
const emptyDraft = (school) => ({
  type: school.suggested,
  date: toDateString(), // today; the inspector can pick an earlier day
  answers: {},
  statuses: {},
  recommendations: [], // new ones: [{ id, text }]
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
  function clearDraft(schoolId) {
    setDrafts(({ [schoolId]: _removed, ...rest }) => rest);
  }
  return (
    <PreviewContext.Provider
      value={{
        drafts,
        updateDraft,
        clearDraft,
        currentSchoolId,
        setCurrentSchoolId,
      }}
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
    draft: school ? preview.drafts[school.id] ?? emptyDraft(school) : null,
    update: (changes) => preview.updateDraft(school, changes),
  };
}
export function displayDate(value) {
  if (!value) return "No date selected";
  return new Date(value + "T12:00:00").toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

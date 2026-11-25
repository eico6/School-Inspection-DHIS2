import React, { createContext, useContext, useEffect, useState } from "react";
import { useDataQuery } from "@dhis2/app-runtime";
import { useParams } from "react-router";
import { useSchools } from "../hooks/SchoolsProvider";

import {
  deleteDraftRecord,
  loadDraftRecord,
  saveDraftRecord,
} from "../offline/drafts";
import { toDateString } from "../utils/plans";

const PreviewContext = createContext(null);
const emptyDraft = (school) => ({
  type: school.suggested,
  date: toDateString(),
  answers: {},
  statuses: {},
  recommendations: [],
});

const ME_QUERY = { me: { resource: "me", params: { fields: "id" } } };

export function PreviewProvider({ children }) {
  const [drafts, setDrafts] = useState({});
  const [saved, setSaved] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [savedJson, setSavedJson] = useState(null);
  const { data: meData, loading: meLoading } = useDataQuery(ME_QUERY);
  const userId = meData?.me?.id ?? "unknown";

  useEffect(() => {
    if (meLoading || loaded) return;
    let cancelled = false;
    loadDraftRecord(userId)
      .then((record) => {
        if (cancelled || !record) return;
        setDrafts((current) => ({ [record.schoolId]: record.draft, ...current }));
        setSavedJson(JSON.stringify(record.draft));
        setSaved({
          schoolId: record.schoolId,
          schoolName: record.schoolName,
          savedAt: record.savedAt,
        });
      })
      .catch(() => {})
      .finally(() => !cancelled && setLoaded(true));
    return () => {
      cancelled = true;
    };
  }, [meLoading, loaded, userId]);
  function updateDraft(school, changes) {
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
    if (saved?.schoolId === schoolId) discardSaved();
  }
  async function saveDraft(school) {
    const draft = drafts[school.id];
    if (!draft) return null;
    const record = await saveDraftRecord({ userId, school, draft });
    setSavedJson(JSON.stringify(draft));
    setSaved({
      schoolId: record.schoolId,
      schoolName: record.schoolName,
      savedAt: record.savedAt,
    });
    return record;
  }
  function discardSaved() {
    const schoolId = saved?.schoolId;
    setSaved(null);
    setSavedJson(null);
    deleteDraftRecord().catch(() => {});
    if (schoolId) {
      setDrafts(({ [schoolId]: _removed, ...rest }) => rest);
    }
  }
  function isUnsaved(schoolId) {
    const draft = drafts[schoolId];
    if (!draft) return false;
    const hasContent =
      Object.keys(draft.answers ?? {}).length > 0 ||
      Object.keys(draft.statuses ?? {}).length > 0 ||
      (draft.recommendations ?? []).length > 0;
    if (!hasContent) return false;
    return saved?.schoolId !== schoolId || JSON.stringify(draft) !== savedJson;
  }
  return (
    <PreviewContext.Provider
      value={{
        drafts,
        updateDraft,
        clearDraft,
        saved,
        loaded,
        saveDraft,
        discardSaved,
        isUnsaved,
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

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
  date: toDateString(), // today; the inspector can pick an earlier day
  answers: {},
  statuses: {},
  recommendations: [], // new ones: [{ id, text }]
});

const ME_QUERY = { me: { resource: "me", params: { fields: "id" } } };

export function PreviewProvider({ children }) {
  const [drafts, setDrafts] = useState({});
  // The draft saved on this device ({ schoolId, schoolName, savedAt }) and
  // whether it has been looked up yet. Pages that send the inspector away when
  // there is no draft must wait for `loaded`, or a reload would bounce them.
  const [saved, setSaved] = useState(null);
  const [loaded, setLoaded] = useState(false);
  // The draft as last saved (JSON), to see whether there is anything new.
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
    if (saved?.schoolId === schoolId) discardSaved();
  }
  // Save draft: keeps the school's draft on the device (the only one).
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
  // Removes the saved draft from the device (and its copy in memory).
  function discardSaved() {
    const schoolId = saved?.schoolId;
    setSaved(null);
    setSavedJson(null);
    deleteDraftRecord().catch(() => {});
    if (schoolId) {
      setDrafts(({ [schoolId]: _removed, ...rest }) => rest);
    }
  }
  // Is there anything in this school's draft that is not saved? An untouched
  // draft (no answers or recommendations yet) is not worth a warning.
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

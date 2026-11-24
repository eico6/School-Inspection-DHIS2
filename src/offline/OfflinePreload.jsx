import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useDataEngine, useDhis2ConnectionStatus } from "@dhis2/app-runtime";
import { useConfig } from "../hooks/ConfigProvider";
import { useSchools } from "../hooks/SchoolsProvider";
import { censusVariables } from "../hooks/useSchoolCensus";
import { CENSUS_QUERY } from "../queries/census";
import { HISTORY_QUERY } from "../queries/history";
import { loadSnapshot, saveSnapshot } from "./snapshot";

// A copy newer than this is not read again by the automatic run.
const FRESH_MS = 30 * 60 * 1000;

const PreloadContext = createContext({
  status: "idle",
  done: 0,
  total: 0,
  failed: 0,
  finishedAt: null,
  run: () => {},
});

// Keeps a copy of every school's past inspections and census values on the
// device (the same copies a school page saves when it is opened), so reports
// can be read offline for schools the inspector has not opened yet. It runs
// by itself once per visit while online, and the inspector can run it again
// with "Save for offline use" (useOfflinePreload().run), which reads
// everything again. One school at a time, in the background; a failed read is
// counted and skipped.
export function OfflinePreloadProvider({ children }) {
  const engine = useDataEngine();
  const { isConnected } = useDhis2ConnectionStatus();
  const config = useConfig();
  const { schools, loading, error } = useSchools();
  const ids = useMemo(() => schools.map((school) => school.id), [schools]);
  const [state, setState] = useState({
    status: "idle", // "idle" | "running" | "done"
    done: 0,
    total: 0,
    failed: 0,
    finishedAt: null,
  });
  const running = useRef(false);
  const started = useRef(false);

  // Ask the browser to keep the saved copies (it may clear them otherwise).
  useEffect(() => {
    navigator.storage?.persist?.().catch(() => {});
  }, []);

  const run = useCallback(
    async ({ force = true } = {}) => {
      if (running.current || ids.length === 0) return;
      running.current = true;
      let failed = 0;
      setState({ status: "running", done: 0, total: ids.length, failed, finishedAt: null });
      for (const [index, schoolId] of ids.entries()) {
        const reads = [
          ["history:" + schoolId, HISTORY_QUERY, { schoolId, programId: config.programId }],
          ["census:" + schoolId, CENSUS_QUERY, censusVariables(schoolId, config)],
        ];
        for (const [key, query, variables] of reads) {
          try {
            const saved = await loadSnapshot(key);
            if (
              !force &&
              saved &&
              Date.now() - new Date(saved.savedAt) < FRESH_MS
            ) {
              continue;
            }
            const data = await engine.query(query, { variables });
            await saveSnapshot(key, data);
          } catch {
            failed += 1; // the school page reads it when it is opened
          }
        }
        setState((current) => ({ ...current, done: index + 1, failed }));
      }
      running.current = false;
      setState((current) => ({
        ...current,
        status: "done",
        failed,
        finishedAt: new Date().toISOString(),
      }));
    },
    [engine, ids, config],
  );

  // Once per visit, when online and the schools are known.
  useEffect(() => {
    if (started.current || !isConnected || loading || error) return;
    if (ids.length === 0) return;
    started.current = true;
    run({ force: false });
  }, [isConnected, loading, error, ids, run]);

  const value = useMemo(
    () => ({ ...state, run, canRun: isConnected && ids.length > 0 }),
    [state, run, isConnected, ids],
  );
  return (
    <PreloadContext.Provider value={value}>{children}</PreloadContext.Provider>
  );
}

export const useOfflinePreload = () => useContext(PreloadContext);

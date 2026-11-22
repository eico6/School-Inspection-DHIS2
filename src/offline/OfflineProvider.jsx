import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  useDataEngine,
  useDhis2ConnectionStatus,
  useSetOnlineStatusMessage,
} from "@dhis2/app-runtime";
import { refillEventIds } from "./eventIds";
import {
  listOutbox,
  onOutboxChange,
  removeFromOutbox,
  resetInterruptedSends,
  STATUS,
} from "./outbox";
import { getLastSentAt, retryItem, sendAll } from "./sync";

const OfflineContext = createContext({
  items: [],
  lastSentAt: null,
  retry: () => {},
  discard: () => {},
});

export function OfflineProvider({ children }) {
  const engine = useDataEngine();
  const { isConnected } = useDhis2ConnectionStatus();
  const setStatusMessage = useSetOnlineStatusMessage();
  const started = useRef(false);
  const [items, setItems] = useState([]);
  const [lastSentAt, setLastSentAt] = useState(getLastSentAt);

  const reload = useCallback(() => {
    listOutbox()
      .then(setItems)
      .catch(() => {});
    setLastSentAt(getLastSentAt());
  }, []);

  useEffect(() => {
    reload();
    return onOutboxChange(reload);
  }, [reload]);

  useEffect(() => {
    if (!isConnected) return;
    (async () => {
      if (!started.current) {
        started.current = true;
        await resetInterruptedSends();
      }
      await refillEventIds(engine).catch(() => {});
      await sendAll(engine).catch(() => {});
    })().catch(() => {}); 
  }, [isConnected, engine]);

  const waiting = items.filter((item) => item.status !== STATUS.FAILED).length;
  const failed = items.filter((item) => item.status === STATUS.FAILED).length;
  useEffect(() => {
    const parts = [];
    if (waiting) parts.push(waiting + " waiting to send");
    if (failed) parts.push(failed + " not sent");
    setStatusMessage(parts.join(" · "));
  }, [waiting, failed, setStatusMessage]);

  const value = useMemo(
    () => ({
      items,
      lastSentAt,
      retry: (id) => retryItem(engine, id).catch(() => {}),
      discard: (id) => removeFromOutbox(id),
    }),
    [items, lastSentAt, engine],
  );
  return (
    <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>
  );
}

export const useOutbox = () => useContext(OfflineContext);

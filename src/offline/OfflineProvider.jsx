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

// Background work: when DHIS2 can be reached, top up the inspection numbers and
// send whatever is waiting in the outbox. It also shares the queue with the
// screens and writes a short summary next to DHIS2's Online/Offline badge.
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
      .catch(() => {}); // storage unavailable: show an empty queue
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
        await resetInterruptedSends(); // a send cut off by closing the app
      }
      // Independent: failing to top up must not stop the sending.
      await refillEventIds(engine).catch(() => {});
      await sendAll(engine).catch(() => {});
    })().catch(() => {}); // the next reconnect tries again
  }, [isConnected, engine]);

  // "2 waiting to send" next to the Online / Offline badge in the header.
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

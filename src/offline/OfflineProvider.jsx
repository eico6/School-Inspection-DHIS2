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
  useAlert,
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
  // Inspections sent in the background (the connection came back, or Try
  // again): the only place the inspector hears that they reached DHIS2.
  const { show: showSent } = useAlert(({ message }) => message, {
    success: true,
    duration: 6000,
  });
  // Kept in a ref so tellSent never changes: the sending below must not run
  // again because an alert function got a new identity.
  const showSentRef = useRef(showSent);
  showSentRef.current = showSent;
  const tellSent = useCallback((sent) => {
    if (sent > 0) {
      showSentRef.current({
        message:
          sent === 1
            ? "1 waiting inspection was sent to DHIS2"
            : sent + " waiting inspections were sent to DHIS2",
      });
    }
  }, []);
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
      tellSent(await sendAll(engine).catch(() => 0));
    })().catch(() => {});
  }, [isConnected, engine, tellSent]);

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
      retry: (id) =>
        retryItem(engine, id)
          .then(tellSent)
          .catch(() => {}),
      discard: (id) => removeFromOutbox(id),
    }),
    [items, lastSentAt, engine, tellSent],
  );
  return (
    <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>
  );
}

export const useOutbox = () => useContext(OfflineContext);

import React, { useEffect, useState } from "react";
import { Tooltip } from "@dhis2/ui";
import { timeLabels } from "../utils/relativeTime";
import classes from "../App.module.css";

export function RelativeTime({ value, dateOnly = false, time }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  const labels = timeLabels(value, dateOnly, now);
  if (!labels) return <span>—</span>;
  return (
    <Tooltip content={labels.exact + (time ? " at " + time : "")}>
      <time
        className={classes.relativeTime}
        dateTime={dateOnly ? value.slice(0, 10) : value}
      >
        {labels.label}
      </time>
    </Tooltip>
  );
}

const DAY_MS = 86400000;
const relative = new Intl.RelativeTimeFormat("en", { numeric: "always" });

// Inspection dates are calendar dates, even when DHIS2 returns a time suffix.
const calendarDay = (date) =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());

export function timeLabels(value, dateOnly = false, now = new Date()) {
  if (!value) return null;
  const date = dateOnly
    ? new Date(value.slice(0, 10) + "T12:00:00")
    : new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  const exact = dateOnly
    ? date.toLocaleDateString("en-GB", {
        day: "numeric", month: "long", year: "numeric",
      })
    : date.toLocaleString("en-GB", {
        day: "numeric", month: "long", year: "numeric",
        hour: "2-digit", minute: "2-digit", second: "2-digit",
        timeZoneName: "short",
      });
  const seconds = (date.getTime() - now.getTime()) / 1000;
  const days = dateOnly
    ? (calendarDay(date) - calendarDay(now)) / DAY_MS
    : seconds / 86400;
  const magnitude = Math.abs(days);
  let amount;
  let unit;
  if (dateOnly && days === 0) return { label: "Today", exact };
  if (dateOnly && days === 1) return { label: "Tomorrow", exact };
  if (!dateOnly && Math.abs(seconds) < 45) {
    return { label: "Just now", exact };
  }
  if (!dateOnly && Math.abs(seconds) < 3600) {
    amount = seconds / 60;
    unit = "minute";
  } else if (!dateOnly && Math.abs(seconds) < 86400) {
    amount = seconds / 3600;
    unit = "hour";
  } else if (magnitude < 7) {
    amount = days;
    unit = "day";
  } else if (magnitude < 30) {
    amount = days / 7;
    unit = "week";
  } else if (magnitude < 365) {
    amount = days / 30.44;
    unit = "month";
  } else {
    amount = days / 365.25;
    unit = "year";
  }
  const count = Math.sign(amount) * Math.max(1, Math.floor(Math.abs(amount)));
  const label = unit === "day" && count === -1
    ? "Yesterday"
    : relative.format(count, unit);
  return { label: label.charAt(0).toUpperCase() + label.slice(1), exact };
}

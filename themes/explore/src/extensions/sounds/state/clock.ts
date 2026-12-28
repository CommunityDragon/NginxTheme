// How long a recording is, for people: "4.4", or "9:01" from a minute on.

const MINUTE = 60;

/** whether the page shows it in minutes */
export const isLong = (seconds: number) => seconds >= MINUTE;

/** a position in a recording that is `total` long, both in the same way */
export function clock(seconds: number, total = seconds) {
  if (!isLong(total)) {
    return seconds.toLocaleString(window.CD.lang, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    });
  }
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / MINUTE)}:${String(whole % MINUTE).padStart(2, "0")}`;
}

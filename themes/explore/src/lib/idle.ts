/** run f in idle time; f gets a deadline that always grants a few ms, even after a timeout */
export const idle = (f: (until: number) => void) => {
  const run = (d?: IdleDeadline) => f(performance.now() + Math.max(d ? d.timeRemaining() : 0, 6));
  "requestIdleCallback" in window
    ? requestIdleCallback(run, { timeout: 120 })
    : setTimeout(run, 16);
};

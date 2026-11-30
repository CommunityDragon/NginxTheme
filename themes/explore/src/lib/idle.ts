// Deferring work to idle time, for the work no first paint waits for.

/** runs task in idle time; it gets a deadline (`until`, performance.now() time) that always
 *  grants a few ms, even after a timeout */
export const inIdleTime = (task: (until: number) => void) => {
  const callTask = (deadline?: IdleDeadline) =>
    task(performance.now() + Math.max(deadline ? deadline.timeRemaining() : 0, 6));
  "requestIdleCallback" in window
    ? requestIdleCallback(callTask, { timeout: 120 })
    : setTimeout(callTask, 16);
};

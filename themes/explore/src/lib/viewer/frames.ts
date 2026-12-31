// When the next picture of a 3D view is drawn. The views ask here and not the browser itself, so that one place can
// hold all of them: a frame on somebody else's page (src/embed) draws nothing while it is out of sight, and goes on
// where it was once it is back.

let isHeld = false;
/** what asked for a picture meanwhile */
const waiting = new Map<number, FrameRequestCallback>();
let count = 0;

/** like requestAnimationFrame, whose numbers are above 0 */
export function askFrame(draw: FrameRequestCallback) {
  if (!isHeld) {
    return requestAnimationFrame(draw);
  }
  count -= 1;
  waiting.set(count, draw);
  return count;
}

export function dropFrame(id: number) {
  if (!waiting.delete(id)) {
    cancelAnimationFrame(id);
  }
}

/** no pictures from now on, or all that wait for one */
export function holdFrames(isOutOfSight: boolean) {
  isHeld = isOutOfSight;
  if (isHeld) {
    return;
  }
  for (const id of waiting.keys()) {
    requestAnimationFrame((now) => {
      const draw = waiting.get(id);
      waiting.delete(id);
      draw?.(now);
    });
  }
}

/** whether somebody can see what is drawn */
export const isInSight = () => !isHeld && !document.hidden;

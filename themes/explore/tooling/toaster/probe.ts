// What the page notes about itself while it is measured: when it drew a picture and with how much, and which of
// its tasks were long. It is put into the page before the page's own code, and works with any viewer that draws
// with WebGL 2.

/** the notes since the last look */
export interface Notes {
  /** when each picture was begun, in ms */
  pictures: number[];
  /** the calls and the triangles of each */
  calls: number[];
  triangles: number[];
  /** the long tasks: when, and how many ms */
  tasks: { start: number; ms: number }[];
}

/** runs in the page: nothing from outside is there */
export function watchPage() {
  const notes: Notes = { pictures: [], calls: [], triangles: [], tasks: [] };
  const drawing = WebGL2RenderingContext.prototype;
  const { clear, drawElements, drawElementsInstanced } = drawing;
  const count = (triangles: number) => {
    notes.calls[notes.calls.length - 1] += 1;
    notes.triangles[notes.triangles.length - 1] += triangles;
  };
  drawing.clear = function (mask) {
    notes.pictures.push(performance.now());
    notes.calls.push(0);
    notes.triangles.push(0);
    clear.call(this, mask);
  };
  drawing.drawElements = function (mode, corners, type, offset) {
    count(corners / 3);
    drawElements.call(this, mode, corners, type, offset);
  };
  drawing.drawElementsInstanced = function (mode, corners, type, offset, times) {
    count((corners / 3) * times);
    drawElementsInstanced.call(this, mode, corners, type, offset, times);
  };

  new PerformanceObserver((list) => {
    for (const { startTime, duration } of list.getEntries()) {
      notes.tasks.push({ start: startTime, ms: duration });
    }
  }).observe({ type: "longtask", buffered: true });

  Object.assign(window, {
    /** hands the notes over, and begins with new ones */
    toasterNotes() {
      const taken = { ...notes };
      Object.assign(notes, { pictures: [], calls: [], triangles: [], tasks: [] });
      return taken;
    },
  });
}

// When a map is drawn (src/extensions/map/state/clock.ts): nothing while nobody looks, and then the one picture that was
// asked for meanwhile.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createClock } from "../../src/extensions/map/state/clock.ts";

/** the browser's frames, which come when the test says so */
function fakeFrames() {
  const waiting = new Map<number, FrameRequestCallback>();
  let count = 0;
  let now = 1000;
  Object.assign(globalThis, {
    requestAnimationFrame(draw: FrameRequestCallback) {
      count += 1;
      waiting.set(count, draw);
      return count;
    },
    cancelAnimationFrame: (id: number) => waiting.delete(id),
  });
  return {
    waiting,
    pass() {
      now += 40;
      const due = [...waiting.values()];
      waiting.clear();
      for (const draw of due) {
        draw(now);
      }
    },
  };
}

test("a map that nobody looks at is not drawn until somebody does", () => {
  const frames = fakeFrames();
  let pictures = 0;
  const clock = createClock({
    draw() {
      pictures += 1;
      return false;
    },
  });

  clock.rest(true);
  clock.redraw();
  clock.redraw();
  assert.equal(frames.waiting.size, 0);

  clock.rest(false);
  frames.pass();
  frames.pass();
  assert.equal(pictures, 1);

  // nothing was asked for: there is nothing to draw after the next rest
  clock.rest(true);
  clock.rest(false);
  assert.equal(frames.waiting.size, 0);
});

test("a picture that was due when somebody looked away comes later", () => {
  const frames = fakeFrames();
  let pictures = 0;
  const clock = createClock({
    draw() {
      pictures += 1;
      return pictures < 3;
    },
  });

  clock.redraw();
  frames.pass();
  clock.rest(true);
  frames.pass();
  assert.equal(pictures, 1);

  clock.rest(false);
  frames.pass();
  frames.pass();
  frames.pass();
  assert.equal(pictures, 3);
});

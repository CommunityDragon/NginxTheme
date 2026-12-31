// The frame on a given picture: it never leaves the picture, and it is never too small to be held.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  drawn,
  type Frame,
  grown,
  inside,
  isWhole,
  leastOf,
  moved,
  placeOn,
  stretched,
  WHOLE,
} from "../../src/extensions/find/state/frame.ts";
import { frameAfterKey, type Scene, startDrag } from "../../src/extensions/find/state/gestures.ts";

const HALF: Frame = { x: 0.25, y: 0.25, width: 0.5, height: 0.5 };
const NO_LEAST = { width: 0, height: 0 };
const rounded = (frame: Frame | undefined) =>
  frame &&
  Object.fromEntries(
    Object.entries(frame).map(([side, value]) => [side, Math.round(value * 1000) / 1000]),
  );

function assertInside({ x, y, width, height }: Frame) {
  const slack = 1e-9;
  assert.ok(x >= 0 && y >= 0 && width >= 0 && height >= 0);
  assert.ok(x + width <= 1 + slack && y + height <= 1 + slack);
}

test("a frame partly or wholly outside comes back in", () => {
  assert.deepEqual(rounded(inside({ x: -0.5, y: 0.5, width: 1, height: 2 })), {
    x: 0,
    y: 0.5,
    width: 0.5,
    height: 0.5,
  });
  assertInside(inside({ x: 3, y: -4, width: 1, height: 1 }, { width: 0.1, height: 0.1 }));
  assert.deepEqual(inside({ x: Number.NaN, y: 0, width: 1, height: 1 }), WHOLE);
  assert.deepEqual(inside({ x: 0, y: 0, width: Number.POSITIVE_INFINITY, height: 1 }), WHOLE);
});

test("it is drawn in every direction", () => {
  const [one, other] = [
    { x: 0.2, y: 0.3 },
    { x: 0.6, y: 0.8 },
  ];
  const wanted = { x: 0.2, y: 0.3, width: 0.4, height: 0.5 };
  assert.deepEqual(rounded(drawn(one, other, NO_LEAST)), wanted);
  assert.deepEqual(rounded(drawn(other, one, NO_LEAST)), wanted);
});

test("it is never smaller than 16 points, also in a corner", () => {
  const least = leastOf({ width: 160, height: 1600 });
  const tiny = drawn({ x: 1, y: 1 }, { x: 1, y: 1 }, least);
  assert.deepEqual(rounded(tiny), { x: 0.9, y: 0.99, width: 0.1, height: 0.01 });
  assert.deepEqual(leastOf({ width: 8, height: 8 }), { width: 1, height: 1 });
});

test("it keeps its size when it is moved, and stops at the edge", () => {
  assert.deepEqual(rounded(moved(HALF, { x: 0.1, y: -0.1 })), { ...HALF, x: 0.35, y: 0.15 });
  assert.deepEqual(rounded(moved(HALF, { x: 9, y: -9 })), { ...HALF, x: 0.5, y: 0 });
});

test("the corner across from the held one stays", () => {
  const pulled = stretched(HALF, { x: 0.1, y: 0.2 }, { corner: "nw", least: NO_LEAST });
  assert.deepEqual(rounded(pulled), { x: 0.1, y: 0.2, width: 0.65, height: 0.55 });
  const over = stretched(HALF, { x: 0.9, y: 0.9 }, { corner: "nw", least: NO_LEAST });
  assert.deepEqual(rounded(over), { x: 0.75, y: 0.75, width: 0.15, height: 0.15 });
});

test("it grows to the picture's edge and shrinks to the least", () => {
  assert.deepEqual(rounded(grown(HALF, { x: 9, y: 0 }, NO_LEAST)), { ...HALF, width: 0.75 });
  const least = { width: 0.1, height: 0.1 };
  assert.deepEqual(rounded(grown(HALF, { x: -9, y: -9 }, least)), {
    ...HALF,
    width: 0.1,
    height: 0.1,
  });
});

const scene: Scene = {
  place: { x: 100, y: 0, width: 400, height: 200 },
  picture: { width: 800, height: 400 },
  frame: HALF,
};

test("the keys", () => {
  const press = (key: string, shiftKey = false) => frameAfterKey({ key, shiftKey }, scene);
  assert.deepEqual(rounded(press("ArrowRight")), { ...HALF, x: 0.27 });
  assert.deepEqual(rounded(press("ArrowUp")), { ...HALF, y: 0.23 });
  assert.deepEqual(rounded(press("ArrowRight", true)), { ...HALF, width: 0.52 });
  assert.deepEqual(rounded(press("ArrowUp", true)), { ...HALF, height: 0.48 });
  assert.deepEqual(press("Escape"), WHOLE);
  assert.equal(press("a"), undefined);
  assert.equal(press("constructor"), undefined);
  // the page's own Escape works again once there is nothing to take back
  assert.equal(
    frameAfterKey({ key: "Escape", shiftKey: false }, { ...scene, frame: WHOLE }),
    undefined,
  );
});

test("a pointer in the frame moves it, one beside it draws a new one, a tremble does neither", () => {
  const inFrame = startDrag(scene, { x: 300, y: 100 });
  assert.equal(inFrame({ x: 302, y: 101 }), undefined);
  assert.deepEqual(rounded(inFrame({ x: 340, y: 100 })), { ...HALF, x: 0.35 });
  const beside = startDrag(scene, { x: 100, y: 0 });
  assert.deepEqual(rounded(beside({ x: 140, y: 40 })), { x: 0, y: 0, width: 0.1, height: 0.2 });
  // the whole picture is no frame that can be moved
  const onWhole = startDrag({ ...scene, frame: WHOLE }, { x: 300, y: 100 });
  assert.deepEqual(rounded(onWhole({ x: 500, y: 200 })), HALF_LOWER);
});
const HALF_LOWER = { x: 0.5, y: 0.5, width: 0.5, height: 0.5 };

test("a corner does not jump to the pointer that holds it beside its middle", () => {
  const corner = startDrag(scene, { x: 190, y: 45 }, "nw");
  assert.deepEqual(rounded(corner({ x: 150, y: 45 })), {
    x: 0.15,
    y: 0.25,
    width: 0.6,
    height: 0.5,
  });
});

test("the picture lies in the middle of its stage", () => {
  const stage = { width: 600, height: 400 };
  assert.deepEqual(placeOn(stage, { width: 1144, height: 372 }), {
    x: 14,
    y: 107,
    width: 572,
    height: 186,
  });
  // a tiny one is not blown up without end
  assert.deepEqual(placeOn(stage, { width: 10, height: 10 }), {
    x: 270,
    y: 170,
    width: 60,
    height: 60,
  });
});

test("a closer look shows the frame and leaves no gap", () => {
  const stage = { width: 600, height: 400 };
  const picture = { width: 1200, height: 800 };
  const corner = { x: 0, y: 0, width: 0.1, height: 0.1 };
  const close = placeOn(stage, picture, corner);
  assert.ok(close.width > 600 && close.x === 0 && close.y === 0);
  assert.deepEqual(placeOn(stage, picture, WHOLE), placeOn(stage, picture));
  assert.ok(isWhole(WHOLE) && !isWhole(HALF));
});

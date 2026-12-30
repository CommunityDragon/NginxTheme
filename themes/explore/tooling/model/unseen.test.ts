// What shows nothing is left out of some pictures (src/lib/scene/unseen.ts), with a stand-in for the graphics card.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createUnseen } from "../../src/lib/scene/unseen.ts";

/** a card that says of every call whether it showed anything */
function createCard(isSeen: () => boolean) {
  const gl = {
    QUERY_RESULT_AVAILABLE: "is there",
    createQuery: () => ({}),
    beginQuery: () => undefined,
    endQuery: () => undefined,
    getQueryParameter: (_: object, what: unknown) => what === "is there" || isSeen(),
  };
  return createUnseen<string>(gl as unknown as WebGL2RenderingContext);
}

/** in which of so many pictures it was drawn */
function drawnIn(pictures: number, isSeen: () => boolean) {
  const unseen = createCard(isSeen);
  return Array.from({ length: pictures }, () => {
    let isDrawn = false;
    unseen.draw("cape", () => {
      isDrawn = true;
    });
    return isDrawn;
  });
}

test("what shows is drawn in every picture", () => {
  assert.ok(drawnIn(12, () => true).every(Boolean));
});

test("what shows nothing is tried again now and then", () => {
  const drawn = drawnIn(20, () => false).filter(Boolean).length;
  assert.ok(drawn > 1 && drawn < 8, `${drawn} times`);
});

test("it is back in every picture once it shows", () => {
  let isSeen = false;
  let picture = 0;
  const drawn = drawnIn(20, () => {
    picture += 1;
    isSeen = picture > 1;
    return isSeen;
  });
  assert.ok(drawn.slice(-10).every(Boolean));
});

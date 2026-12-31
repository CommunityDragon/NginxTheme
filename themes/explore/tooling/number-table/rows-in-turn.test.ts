// Which rows of a long table are drawn at once and which after them (src/lib/rows-in-turn.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { facesNow } from "../../src/lib/rows-in-turn.ts";

const rows = (level: number) =>
  Array.from({ length: 10 }, (_, place) => ({ key: `champion${place}`, level }));
const levels = (faces: ({ level: number } | undefined)[]) =>
  faces.map((face) => face?.level ?? "-").join("");
const drawnOf = (faces: ReturnType<typeof rows>) => new Map(faces.map((face) => [face.key, face]));

test("a table that opens has the rows in sight first and the others in turns", () => {
  const opened = facesNow(rows(1), new Map(), { first: 0, last: 3, others: 0 });
  assert.equal(levels(opened.faces), "1111------");
  assert.ok(opened.isBehind);

  const drawn = drawnOf(opened.faces.flatMap((face) => face ?? []));
  const next = facesNow(rows(1), drawn, { first: 0, last: 3, others: 4 });
  assert.equal(levels(next.faces), "11111111--");
  // what is drawn already is the same object, so nothing of it is done again
  assert.equal(next.faces[0], opened.faces[0]);
});

test("another level is in the rows in sight at once, and in all of them at the end", () => {
  const drawn = drawnOf(rows(1));
  const moved = facesNow(rows(9), drawn, { first: 4, last: 6, others: 0 });
  assert.equal(levels(moved.faces), "1111999111");
  const last = facesNow(rows(9), drawnOf(moved.faces.flatMap((face) => face ?? [])), {
    first: 4,
    last: 6,
    others: 40,
  });
  assert.equal(levels(last.faces), "9999999999");
  assert.equal(last.isBehind, false);
});

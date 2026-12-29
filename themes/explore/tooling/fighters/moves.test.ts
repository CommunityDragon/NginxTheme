// The moves of a 2XKO fighter: their buttons, their headings and the order of the videos.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Fighter } from "../../src/extensions/fighters/state/files.ts";
import { smallVersion } from "./fixture.ts";

const { stepsOf } = await import("../../src/extensions/fighters/state/buttons.ts");
const { hasUnknownButtons, moveGroups, videosInOrder } = await import(
  "../../src/extensions/fighters/state/moves.ts"
);

const [ahri, withoutMoves] = smallVersion().lists.fighters.value;

/** "down-forward H" */
const drawn = (input: string) => stepsOf(input).map((step) => step.map(({ id }) => id).join(" "));

test("two directions are the one between them", () => {
  assert.deepEqual(drawn("down+forward+H"), ["down-forward H"]);
  assert.deepEqual(
    stepsOf("down+S1")[0].map(({ look }) => look),
    ["direction", "button"],
  );
});

test("steps come one after the other, words stand in front of their button", () => {
  assert.deepEqual(drawn("S1 > S1"), ["S1", "S1"]);
  assert.deepEqual(drawn("air S2"), ["air S2"]);
  assert.equal(stepsOf("hold S1")[0][0].look, "word");
});

test("moves are under their headings, one without a kind under the last", () => {
  assert.deepEqual(
    moveGroups(ahri).map(({ id, moves }) => [id, ...moves.map((move) => move.id)]),
    [
      ["normals", "claw"],
      ["specials", "foxfire_blast"],
      ["assists", "help"],
      ["others", "tail_whip"],
    ],
  );
});

test("the page says that buttons are missing only where some are", () => {
  assert.equal(hasUnknownButtons(ahri), true);
  assert.equal(hasUnknownButtons(withoutMoves), false);
});

test("videos go from the normals to the ultimate, on the ground before in the air", () => {
  const inputs = ["S1+S2", "air L", "super S1", "T", "S2", "H", "L", null, "down+S1"];
  const videos = inputs.map((input, index) => ({ id: `${index}`, input }));
  assert.deepEqual(
    videosInOrder({ videos } as unknown as Fighter).map(({ input }) => input),
    ["L", "H", "air L", "down+S1", "S2", "super S1", "S1+S2", "T", null],
  );
});

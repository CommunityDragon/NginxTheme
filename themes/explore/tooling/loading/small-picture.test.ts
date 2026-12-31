// The addresses of small pictures (src/lib/small-picture.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { smallPicture } from "../../src/lib/small-picture.ts";

test("a picture of a patch has a small one", () => {
  assert.equal(smallPicture("/lol/latest/game/fox.png", 80), "/thumb/80/lol/latest/game/fox.png");
});

test("what is no picture has none, and neither has one that is small already", () => {
  assert.equal(smallPicture("/lol/latest/game/fox.skn", 80), "");
  assert.equal(smallPicture("/thumb/80/lol/latest/game/fox.png", 160), "");
});

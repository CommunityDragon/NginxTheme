// Which files the panel can play (src/lib/rows.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { iconOf, kindOf, playableOf } from "../../src/lib/rows.ts";

test("a sound of TFT is played from the file next to it that a browser knows", () => {
  assert.equal(kindOf("a_ahri_move01.binka"), "audio");
  assert.equal(iconOf("a_ahri_move01.binka"), "audio");
  assert.equal(
    playableOf("https://x.y/tft/a_ahri_move01.binka"),
    "https://x.y/tft/a_ahri_move01.ogg",
  );
});

test("other files are played as they are", () => {
  assert.equal(playableOf("https://x.y/lor/one.ogg"), "https://x.y/lor/one.ogg");
  assert.equal(playableOf("https://x.y/binka.webm"), "https://x.y/binka.webm");
});

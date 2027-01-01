// Which files the panel can play (src/lib/rows.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { iconOf, kindOf, playableOf } from "../../src/lib/rows.ts";

const named = (...names: string[]) => names.map((name) => ({ name }));

test("a sound of TFT is played from the file next to it that a browser knows", () => {
  const [sound, playable] = named("a_ahri_move01.binka", "a_ahri_move01.ogg");
  assert.equal(kindOf(sound.name), "audio");
  assert.equal(iconOf(sound.name), "audio");
  assert.equal(playableOf(sound, [sound, playable]), playable);
});

test("a sound without such a file, as in 2XKO, is not played", () => {
  const rows = named("audio_back_wav.binka", "audio_card_wav.binka");
  assert.equal(playableOf(rows[0], rows), undefined);
});

test("other files are played as they are", () => {
  const rows = named("one.ogg", "binka.wav");
  assert.deepEqual(
    rows.map((row) => playableOf(row, rows)),
    rows,
  );
});

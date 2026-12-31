// What the page of a skin says that it has of its own (src/extensions/skins/state/skin-assets).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { OwnClip, SkinAssets } from "../../src/extensions/skins/state/skin-assets.ts";
import "../list-library.ts";

const { groupsOfAssets } = await import("../../src/extensions/skins/state/skin-assets.ts");
const { filtersIn, ownKindsIn } = await import("../../src/extensions/skins/state/patches.ts");

const SKIN = 1201007;
const OTHER = 1201004;

const clip = (name: string, more: Partial<OwnClip> = {}): OwnClip => ({
  name,
  file: `game/assets/characters/cinder/skins/skin07/animations/cinder_skin07_${name}.anm`,
  skin: SKIN,
  playedBy: [],
  ...more,
});

const groups = (more: Partial<SkinAssets>) =>
  groupsOfAssets({ id: SKIN, own: [], borrowed: [], icons: [], ...more }, "cinder");

const clipsOf = (...animations: OwnClip[]) => groups({ own: ["animations"], animations })[0].clips;

test("a skin with nothing of its own has no groups", () => {
  assert.deepEqual(groups({}), []);
});

test("its parts keep the order of the files, and the animations stand for themselves", () => {
  const [own, ...others] = groups({
    own: ["voice", "sounds", "recall", "animations", "effects"],
    animations: [clip("Recall"), clip("Dance_Loop")],
  });
  assert.deepEqual(own.parts, ["voice", "sounds", "effects"]);
  assert.equal(own.count, 2);
  assert.equal(own.from, "");
  assert.deepEqual(others, []);
});

test("clips that begin with the same word are one link, which leads to the plain one", () => {
  const intro = clip("Dance_Intro", { playedBy: ["Dance"] });
  const loop = clip("Dance_Loop", { playedBy: ["Dance"] });
  assert.deepEqual(clipsOf(intro, loop), [{ label: "Dance", clip: "Dance" }]);
  assert.deepEqual(clipsOf(clip("Recall_Winddown"), clip("Recall")), [
    { label: "Recall", clip: "Recall" },
  ]);
});

test("one alone is called by its whole name, and the spells are apart", () => {
  const spells = clipsOf(clip("Spell1"), clip("Spell1_ToIdle"), clip("Spell4_Leap"));
  assert.deepEqual(spells, [
    { label: "Spell 1 (Q)", clip: "Spell1" },
    { label: "Spell 4 (R) leap", clip: "Spell4_Leap" },
  ]);
});

test("what players ask for is first, a clip of any other name comes too", () => {
  const names = ["Attack1", "Zigzag", "Run_Homeguard", "Death", "Joke", "Recall"];
  assert.deepEqual(
    clipsOf(...names.map((name) => clip(name))).map((link) => link.clip),
    ["Recall", "Joke", "Run_Homeguard", "Death", "Attack1", "Zigzag"],
  );
});

test("a clip without a name goes by the clip that plays it, or by its file", () => {
  assert.deepEqual(clipsOf(clip("{0a1b2c3d}", { playedBy: ["Recall"] })), [
    { label: "Recall", clip: "Recall" },
  ]);
  const file = "game/assets/characters/cinder/skins/skin07/animations/cinder_skin07_wink.anm";
  assert.deepEqual(clipsOf(clip("{0a1b2c3d}", { file })), [{ label: "Wink", clip: "{0a1b2c3d}" }]);
});

test("a file that two clips play counts once", () => {
  const { file } = clip("Idle1");
  const [own] = groups({
    own: ["animations"],
    animations: [clip("Idle1"), clip("Idle2", { file })],
  });
  assert.equal(own.count, 1);
});

test("what comes from another skin is under that one", () => {
  const animations = [clip("Dance", { skin: OTHER }), clip("Recall")];
  const [own, borrowed] = groups({
    own: ["recall", "animations"],
    borrowed: [{ skin: OTHER, parts: ["voice", "animations"] }],
    animations,
  });
  assert.deepEqual(
    own.clips.map(({ label }) => label),
    ["Recall"],
  );
  assert.equal(borrowed.from, String(OTHER));
  assert.deepEqual(borrowed.parts, ["voice"]);
  assert.deepEqual(borrowed.clips, [{ label: "Dance", clip: "Dance" }]);
});

test("an effect of another skin is only told where the skin has none", () => {
  const borrowed = [{ skin: OTHER, parts: ["effects"] }];
  assert.equal(groups({ own: ["effects"], borrowed }).length, 1);
  assert.equal(groups({ borrowed })[0].from, String(OTHER));
});

test("a patch is asked for what its files say", () => {
  assert.deepEqual(ownKindsIn("lol/latest"), ["voice", "recall", "animations", "sounds"]);
  assert.deepEqual(ownKindsIn("lol/9.6"), ["voice", "sounds"]);
  assert.deepEqual(ownKindsIn("lol/8.1"), []);
  assert.ok(!filtersIn("lol/latest", "skins").some((name) => String(name) === "own"));
});

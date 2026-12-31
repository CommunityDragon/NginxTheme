// The names of animations and parts in the visitor's language: how they are put together, that every language has the
// same words, and that the makers' names stay for the links and the filter.
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { afterEach, test } from "node:test";
import "../list-library.ts";
import { type ClipWords, translatorTo } from "../../src/lib/character/clip-words.ts";
import type { Clip } from "../../src/lib/character/clips.ts";

const { localNames, nameClips, speakWith } = await import("../../src/lib/character/clip-names.ts");
const { clipsOf } = await import("../../src/extensions/models/state/clips.ts");

const WORDS = new URL("../../src/lib/character/words/", import.meta.url);
const wordsOf = (tag: string): ClipWords =>
  JSON.parse(readFileSync(new URL(`${tag}.json`, WORDS), "utf8"));
const tags = readdirSync(WORDS).map((file) => file.replace(".json", ""));
const pagesIn = readdirSync(new URL("../../src/i18n/locales/", import.meta.url));

const inLanguage = (tag: string, ...names: string[]) => translatorTo(wordsOf(tag))(names);

afterEach(() => speakWith(undefined));

test("every language of the site has the same words, and none is empty", () => {
  assert.deepEqual(tags.map((tag) => `${tag}.json`).sort(), pagesIn.sort());
  const english = wordsOf("en");
  for (const tag of tags) {
    const { names, ways, inBrackets, between } = wordsOf(tag);
    assert.deepEqual(Object.keys(names), Object.keys(english.names), tag);
    assert.deepEqual(Object.keys(ways), Object.keys(english.ways), tag);
    assert.ok([...Object.values(names), ...Object.values(ways), between].every(Boolean), tag);
    assert.match(inBrackets, /^\{name\}.+\{ways\}.$/, tag);
  }
});

test("two words of a language are never the same, so that two animations are told apart", () => {
  for (const tag of tags) {
    const { names, ways } = wordsOf(tag);
    for (const words of [names, ways]) {
      const all = Object.values(words);
      const twice = all.filter((word, place) => all.indexOf(word) !== place);
      assert.deepEqual(twice, [], tag);
    }
  }
});

test("the first letter of a name is a capital, also in Turkish", () => {
  // a plain toUpperCase would write "Iniş"
  assert.ok(Object.values(wordsOf("tr").ways).every((word) => !word.startsWith("i")));
});

test("a name says what it is first, and the rest in brackets", () => {
  assert.deepEqual(inLanguage("zh-CN", "Idle 1", "Dance intro", "Run haste", "Eye happy"), [
    "待机 1",
    "跳舞（开场）",
    "奔跑（加速）",
    "眼睛（开心）",
  ]);
  assert.deepEqual(inLanguage("de", "Laugh loop", "Fast run 2", "Open mouth", "Idle var 02"), [
    "Lachen (Schleife)",
    "Laufen 2 (schnell)",
    "Mund (offen)",
    "Ruhe (Variante 02)",
  ]);
});

test("what leads from one to another has an arrow", () => {
  assert.deepEqual(inLanguage("zh-CN", "Idle to run", "Into idle", "Dance into"), [
    "待机 → 奔跑",
    "→ 待机",
    "跳舞（进入）",
  ]);
  assert.deepEqual(inLanguage("ru", "Spell 1 (Q) to idle"), ["Умение 1 (Q) → Покой"]);
});

test("a spell keeps its key, with what else there is to say", () => {
  assert.deepEqual(
    inLanguage("de", "Spell 1 (Q)", "Spell 4 (R) windup", "Spell 3 (E) -90", "Spell 2 (W) run"),
    [
      "Fähigkeit 1 (Q)",
      "Fähigkeit 4 (R, Ausholen)",
      "Fähigkeit 3 (E, -90)",
      "Fähigkeit 2 (W) · Laufen",
    ],
  );
});

test("an animation of a later patch needs nothing: what is not known stays as it is", () => {
  const names = ["Moonwalk 3", "Stand up to sit", "Constructor", "Foo (2)", "Default_Headtrack"];
  assert.deepEqual(inLanguage("zh-CN", ...names), names);
  assert.deepEqual(
    inLanguage("zh-CN", "Moonwalk dance loop", "Moonwalk to idle", "Dance moonwalk"),
    ["Moonwalk 跳舞（循环）", "Moonwalk → 待机", "跳舞 moonwalk"],
  );
});

test("two that come out the same get a number", () => {
  assert.deepEqual(inLanguage("de", "Cast loop", "Cast cycle", "Damage", "Damaged"), [
    "Zaubern (Schleife)",
    "Zaubern (Schleife, 2)",
    "Getroffen",
    "Getroffen (2)",
  ]);
});

test("in English nothing changes", () => {
  const names = ["Idle 1", "Run to idle"];
  assert.equal(localNames(names), names);
  const clip = { name: "Idle1", label: "Idle 1" } as Clip;
  nameClips([clip]);
  assert.deepEqual(clip, { name: "Idle1", label: "Idle 1" });
});

test("a list keeps its order and the makers' names, and has the English ones for the filter", () => {
  const animations = ["PetPenguTaunt", "PetPenguIdleIn", "PetPenguDanceLoop"].map((name) => ({
    name: `AS_${name}`,
    seconds: 1,
  }));
  const model = { key: "pengu", kind: "tactician", package: "", file: "", animations };
  const plain = clipsOf(model).clips;
  speakWith(translatorTo(wordsOf("zh-CN")));
  const { clips, idle } = clipsOf(model);
  assert.deepEqual(
    clips.map(({ name }) => name),
    plain.map(({ name }) => name),
  );
  assert.deepEqual(
    clips.map(({ label, english }) => [label, english]),
    [
      ["跳舞（循环）", "Dance loop"],
      ["待机（进入）", "Idle in"],
      ["嘲讽", "Taunt"],
    ],
  );
  assert.equal(idle?.name, "AS_PetPenguIdleIn");
});

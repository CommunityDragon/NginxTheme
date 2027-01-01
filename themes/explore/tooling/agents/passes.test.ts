// What a pass of VALORANT gives, and which pass a thing is from (src/extensions/agents/state/passes.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Chapter, Pass, Reward } from "../../src/extensions/agents/state/files.ts";
import {
  createPassFinder,
  isFree,
  mainReward,
  partsOf,
  withoutBlanks,
} from "../../src/extensions/agents/state/passes.ts";

const reward = (kind: Reward["kind"], id: string | null, isFreeOne = false): Reward => ({
  kind,
  id,
  name: id ?? "",
  picture: kind === "titles" ? null : `${id}.png`,
  amount: 1,
  isFree: isFreeOne,
});

const chapter = (levels: Reward[], rewards: Reward[] = [], isEpilogue = false): Chapter => ({
  isEpilogue,
  levels: levels.map((one, place) => ({ xp: place * 1000, reward: one })),
  rewards,
});

const passWith = (chapters: Chapter[]) => ({ id: "pass", chapters }) as Pass;

const battlePass = passWith([
  chapter(
    [reward("skins", "pistol"), reward("cards", "card"), reward("currencies", "points")],
    [reward("titles", "title", true)],
  ),
  chapter([reward("sprays", "spray"), reward("cards", "card2"), reward("skins", "knife")]),
  chapter([reward("skins", "gilded"), reward("titles", null), reward("cards", "last")], [], true),
]);

test("a battle pass has its chapters, with what everybody gets at the end of each", () => {
  const parts = partsOf(battlePass);
  assert.deepEqual(
    parts.map((part) => part.chapter),
    [1, 2, undefined],
  );
  assert.deepEqual(
    parts.map(({ isEpilogue }) => isEpilogue),
    [false, false, true],
  );

  const [{ rewards }] = parts;
  assert.deepEqual(
    rewards.map(({ reward: { id }, xp }) => [id, xp]),
    [
      ["pistol", 0],
      ["card", 1000],
      ["points", 2000],
      ["title", undefined],
    ],
  );
});

test("a small pass is one row of rewards", () => {
  const gear = passWith([
    chapter([reward("sprays", "one", true)]),
    chapter([reward("skins", "two", true)]),
  ]);
  const [part, ...others] = partsOf(gear);
  assert.equal(others.length, 0);
  assert.equal(part.chapter, undefined);
  assert.equal(part.rewards.length, 2);

  const [{ levels }] = battlePass.chapters;
  assert.equal(
    partsOf(passWith([{ isEpilogue: false, levels, rewards: [] }]))[0].chapter,
    undefined,
  );
});

test("a pass is free when all it gives is", () => {
  assert.equal(isFree(battlePass), false);
  assert.equal(isFree(passWith([chapter([reward("sprays", "one", true)])])), true);
});

test("the last skin before the epilogue stands for a pass, or else its last card", () => {
  assert.equal(mainReward(battlePass)?.id, "knife");
  const small = passWith([chapter([reward("cards", "card"), reward("sprays", "spray")])]);
  assert.equal(mainReward(small)?.id, "card");
  assert.equal(mainReward(passWith([chapter([reward("titles", "title")])])), undefined);
});

test("a thing knows the pass it is from, a currency is in all of them", () => {
  const passOf = createPassFinder([battlePass]);
  assert.equal(passOf("titles", "title"), battlePass);
  assert.equal(passOf("skins", "gilded"), battlePass);
  assert.equal(passOf("cards", "knife"), undefined);
  assert.equal(passOf("currencies", "points"), undefined);
});

test("a level of the first versions that gives nothing is left out", () => {
  const first = chapter([reward("cards", "card"), reward("sprays", "spray")]);
  const blank = { xp: 500, reward: null };
  const raw = passWith([{ ...first, levels: [blank, ...first.levels] } as unknown as Chapter]);
  assert.deepEqual(withoutBlanks(raw).chapters, [first]);
});

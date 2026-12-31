// What a change is called and how it is written (src/lib/changes/values.ts, src/lib/changed-numbers.ts).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { Change } from "../../src/lib/changes/files.ts";

Object.assign(globalThis, { window: { CD: { lang: "en" } } });
const { written } = await import("../../src/lib/changed-numbers.ts");
const { basisOf, labelOf } = await import("../../src/lib/changes/values.ts");
const { nameInChinese } = await import("../../src/lib/changes/chinese.ts");
const { roundsOf } = await import("../../src/lib/changes/match-rules.ts");

const ENGLISH = new URL("../../src/lib/changes/i18n/en.json", import.meta.url);

const t = (key: string, values?: Record<string, unknown>) =>
  values ? `${key} ${JSON.stringify(values)}` : key;

const change = (what: string, to: number[], more: Partial<Change> = {}): Change => ({
  what,
  from: null,
  to,
  ...more,
});

const lines = (...changes: Change[]) =>
  changes.map((one) =>
    [labelOf(one, t as never), basisOf(one, t as never), written(one, one.to)].join("|"),
  );

test("numbers of League", () => {
  assert.deepEqual(
    lines(
      change("cooldown", [8, 7, 6]),
      change("ratio.TotalDamage.bonus ad", [0.6]),
      change("value.BaseDamagePerTick", [10, 20]),
    ),
    [
      "Cooldown||8 / 7 / 6 s",
      'Total damage|by_bonus {"stat":"ad"}|60%',
      "Base damage per tick||10 / 20",
    ],
  );
});

test("numbers of Teamfight Tactics", () => {
  assert.deepEqual(
    lines(
      change("value.DamageAP", [74, 110, 165], { per: "star" }),
      change("value.AttackSpeedMinusOne", [0.1, 0.15], {
        percent: true,
        per: "units",
        units: [2, 4],
      }),
      change("stat.attackDamage", [0.2], { percent: true }),
    ),
    [
      "Damage AP|perStar|74 / 110 / 165",
      'Attack speed|withUnits {"n":"2 / 4"}|10 / 15%',
      "Attack damage||20%",
    ],
  );
});

test("the shop, levels and rounds of a match", () => {
  const texts: Record<string, string> = JSON.parse(readFileSync(ENGLISH, "utf8"));
  const english = (key: string, values?: Record<string, unknown>) =>
    (texts[key] ?? key).replace("{n}", String(values?.n));
  const said = (what: string) => {
    const one = change(what, []);
    return `${labelOf(one, english as never)} ${basisOf(one, english as never)}`.trim();
  };

  assert.deepEqual(
    ["odds.shop.level 8", "copies", "sells.2", "experience.next.level 7", "rounds.3"].map(said),
    [
      "Shop odds at level 8",
      "Copies of a champion by cost",
      "Selling price ★★ by cost",
      "Experience for the next level at level 7",
      "Rounds in stage 3",
    ],
  );
  assert.deepEqual(["playerRerollPrice", "incomeWins", "stageDamage"].map(said), [
    "Price of a new shop",
    "Gold for a win streak",
    "Damage of a lost round by stage",
  ]);

  const odds = change("odds.shop.level 8", [0.15, 0.2, 0.32, 0.3, 0.03], { percent: true });
  assert.equal(written(odds, odds.to), "15 / 20 / 32 / 30 / 3%");
});

test("a number this page does not know yet is called what the file calls it", () => {
  const name = { en: "Leash range", zh: "拴系距离" };
  assert.deepEqual(lines(change("stat.leashRange", [900], { name }), change("leash", [900])), [
    "Leash range||900",
    "Leash||900",
  ]);
});

test("the rounds of a stage are said in the page's words", () => {
  const words = (key: string) =>
    ({ round_players: "Spieler", round_carousel: "Karussell" })[key] ?? key;
  const text = { en: "Stage 3: players, carousel, duel", zh: "第 3 阶段：玩家对战、选秀、duel" };
  assert.equal(roundsOf(text, words as never), "Spieler, Karussell, Duel");
  assert.equal(roundsOf(null, words as never), "");
  assert.equal(basisOf(change("rounds.3", []), t as never), 'inStage {"n":"3"}');
});

test("Riot's names of numbers, in the Chinese of the page", () => {
  assert.equal(nameInChinese("BaseDamage", "zh"), "基础伤害");
  assert.equal(nameInChinese("BaseDamage", "zh-TW"), "基礎傷害");
  assert.equal(nameInChinese("SlowDuration", "zh-HK"), "減速時間");
  assert.equal(nameInChinese("BaseDamage", "de"), undefined);
  assert.equal(nameInChinese("SomethingElse", "zh"), undefined);
});

test("a name made of known words needs no translation of its own", () => {
  const named = (name: string) => nameInChinese(name, "zh-CN");
  assert.equal(named("OnHitDamageReduction"), "攻击特效伤害减免");
  assert.equal(named("WallHitDamage"), "墙体命中伤害");
  assert.equal(named("Q2BaseDamage"), "Q2 基础伤害");
  // what kind of number it is comes first, wherever Riot writes it
  assert.equal(named("StunDurationMax"), "最大眩晕时间");
  // and so does what it is counted in, or for whom it is
  assert.equal(named("DamagePerSecondPerStack"), "每层每秒伤害");
  assert.equal(named("HealPer100AP"), "每 100 法术强度治疗量");
  assert.equal(named("DamageToMinions"), "对小兵伤害");
  assert.equal(named("Level4HPTooltip"), "4 级生命值（说明）");
  // one unknown word: nothing is half English
  assert.equal(named("MaxDamageNL"), undefined);
  assert.equal(named("ConstructorDamage"), undefined);
});

// How the page writes stats, prices and lists of numbers.

import { inPercent, written } from "../../../lib/amounts.ts";
import type { Translate } from "../../../lib/dict";
import { TEST_SERVER } from "../../../lib/versions.ts";
import { type GameWord, ownText, spelledOut, wordFor, wordIn } from "../../../lib/words.ts";
import type { ListedItem } from "./files.ts";
import type { Stats } from "./stats.ts";

/** the game counts what a champion restores per 5 seconds, its files per second */
const SECONDS = 5;

/** stats that are a share: 0.3 is 30% */
const IN_PERCENT =
  /Percent$|^(?:attackSpeed|critChance|critDamage|lifeSteal|omnivamp|tenacity|slowResist|healAndShieldPower)$/;

const PERCENT = 100;

const PER_SECOND = /^(?:health|mana)Regen$/;

/** nothing gives half a point of armor: less than one of a stat is a share, also of one that came later */
const isShare = (stat: string, value: number) =>
  IN_PERCENT.test(stat) || (!PER_SECOND.test(stat) && value !== 0 && Math.abs(value) < 1);

/** what an item gives of a stat: "30%", "300" */
export function amountOf(stat: string, value: number) {
  if (isShare(stat, value)) {
    return inPercent(value);
  }
  return written(PER_SECOND.test(stat) ? value * SECONDS : value);
}

/** the unit of a stat of an item that gives this much, and how many of it are 1 in the files */
export function measureOf(stat: string, value: number) {
  if (isShare(stat, value)) {
    return { unit: "%", times: PERCENT };
  }
  return { unit: "", times: PER_SECOND.test(stat) ? SECONDS : 1 };
}

const SHARED_NAME: Record<string, string> = {
  moveSpeedPercent: "moveSpeed",
  armorPenetrationPercent: "armorPenetration",
  magicPenetrationPercent: "magicPenetration",
  totalAttackSpeedPercent: "attackSpeed",
};

export const statName = (stat: string, t: Translate) =>
  wordFor(t, "stat", SHARED_NAME[stat] ?? stat, spelledOut(stat.replace(/Percent$/, "")));

/** how many items give a stat that is worth looking for */
const SOME = 5;

/** the stats some of the items give that the view has no text for, as they came later */
export function laterStats(items: ListedItem[], t: Translate) {
  const given = items
    .flatMap(({ stats }) => Object.keys(stats))
    .filter((stat) => !ownText(t, `stat_${SHARED_NAME[stat] ?? stat}`));
  return [...new Set(given)].filter((stat) => given.filter((one) => one === stat).length >= SOME);
}

/** the heading of an augment's rarity: "Prismatic" */
export const rarityName = (rarity: string, t: Translate, words: GameWord[] = []) =>
  wordFor(
    t,
    "group",
    rarity === "eventchoice" ? "event" : rarity,
    wordIn(words, "rarity", rarity)?.name,
  );

/** "Patch 16.24", or the test server */
export const patchName = (version: string, t: Translate) =>
  version === TEST_SERVER ? t("testServer") : t("patchN", { patch: version });

/** "Mar 2026": the folders of the patches are a few days late at times, so the day stays out of it */
export const monthOf = (time: number) =>
  new Date(time)
    .toLocaleDateString(window.CD.lang === "en" ? "en-GB" : window.CD.lang, {
      calendar: "gregory", // Thai years begin with the Buddha's
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    })
    .replace(/\bSept\b(?!\.)/, "Sep");

/** one cell of a champion's stats */
export interface StatCell {
  id: string;
  /** the resource has the game's own name: "Energy" */
  name?: string;
  /** a second stat in the same cell */
  and?: string;
  value: string;
  /** what items and the level's attack speed add to it, "" for nothing */
  bonus: string;
}

const whole = (value: number) => String(Math.round(value));
const withPlus = (value: number, text: string) => (value > 0 ? `+${text}` : "");

/** the seconds that the game counts health and mana in, and its files do not */
export const inFiveSeconds = (value: number) => value * SECONDS;

/** the stats in the order of the game's own panel */
export function statCells(stats: Stats, resource = ""): StatCell[] {
  const plain = (id: string): StatCell => {
    const { total, bonus } = stats[id];
    return { id, value: whole(total), bonus: withPlus(Math.round(bonus), whole(bonus)) };
  };
  const regen = (id: string): StatCell => {
    const { total, bonus } = stats[id];
    const inFive = (value: number) => written(inFiveSeconds(value));
    return { id, value: inFive(total), bonus: withPlus(bonus, inFive(bonus)) };
  };
  const share = (id: string): StatCell => ({ id, value: inPercent(stats[id].total), bonus: "" });
  /** a number and a share, as the game shows both kinds of penetration */
  const pair = (id: string, flat: string, percent: string): StatCell => ({
    id,
    value: `${whole(stats[flat].total)} | ${inPercent(stats[percent].total)}`,
    bonus: "",
  });

  return [
    plain("health"),
    { ...plain("mana"), name: resource },
    regen("healthRegen"),
    regen("manaRegen"),
    plain("attackDamage"),
    plain("abilityPower"),
    {
      id: "attackSpeed",
      value: stats.attackSpeed.total.toFixed(2),
      bonus: withPlus(stats.attackSpeed.bonus, inPercent(stats.attackSpeed.bonus)),
    },
    plain("abilityHaste"),
    plain("armor"),
    plain("magicResist"),
    share("critChance"),
    plain("moveSpeed"),
    pair("armorPenetration", "lethality", "armorPenetrationPercent"),
    pair("magicPenetration", "magicPenetration", "magicPenetrationPercent"),
    pairOfShares(stats),
    plain("attackRange"),
  ];
}

const pairOfShares = ({ lifeSteal, omnivamp }: Stats): StatCell => ({
  id: "lifeSteal",
  and: "omnivamp",
  value: `${inPercent(lifeSteal.total)} | ${inPercent(omnivamp.total)}`,
  bonus: "",
});

// What is different since an older patch (src/extensions/numbers/state/since.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Ability, Champion, Item } from "../../src/extensions/numbers/state/files.ts";

Object.assign(globalThis, { window: { CD: { lang: "en" } } });
const { championSince, isSame, thingSince } = await import(
  "../../src/extensions/numbers/state/since.ts"
);

const asIs = <T>(thing: T) => thing;

const orb: Ability = {
  slot: "Q",
  spell: "AhriQ",
  name: "Orb of Deception",
  ranks: 5,
  description: "Deals 40/65/90/115/140 (+40% AP) magic damage on the way out, then true damage.",
  cooldown: [7, 7, 7, 7, 7],
  cost: [55, 65, 75, 85, 95],
  costText: "55/65/75/85/95 Mana",
  range: [900],
};
const charm: Ability = {
  slot: "E",
  spell: "AhriE",
  name: "Charm",
  ranks: 5,
  description: "Blows a kiss that charms the first enemy hit.",
};

const ahri = (stats: Record<string, number>, abilities: Ability[]) =>
  ({ alias: "Ahri", stats, abilities }) as Champion;

test("numbers of a champion", () => {
  const old = ahri({ health: 526, healthPerLevel: 104.5, healthRegen: 1.3, armor: 21 }, [
    { ...orb, cooldown: [9, 8, 7, 6, 5], description: orb.description.replace("40%", "35%") },
    charm,
  ]);
  const now = ahri({ health: 590, healthPerLevel: 104, healthRegen: 0.5, armor: 21 }, [orb, charm]);
  const { stats, abilities } = championSince(now, old, asIs);

  assert.deepEqual(stats, [
    { what: "health", isPerLevel: false, from: "526", to: "590" },
    { what: "health", isPerLevel: true, from: "104.5", to: "104" },
    { what: "healthRegen", isPerLevel: false, from: "6.5", to: "2.5" },
  ]);
  const orbSince = abilities.get("AhriQ");
  assert.deepEqual(orbSince?.rows, [{ what: "cooldown", from: "9/8/7/6/5", to: "7" }]);
  assert.equal(orbSince?.text?.from.includes("+35% AP"), true);
  assert.equal(isSame(abilities.get("AhriE") ?? { rows: [], isNew: true }), true);
});

test("what only a match knows is a question mark, and moved spaces are no difference", () => {
  const since = (from: string, to: string) => {
    const [then, now] = [from, to].map((description) => ahri({}, [{ ...orb, description }]));
    return championSince(now, then, asIs).abilities.get("AhriQ") ?? { rows: [] };
  };

  assert.deepEqual(since("Heals after @f1@ marks.", "Heals after 4 marks.").text, {
    from: "Heals after ? marks.",
    to: "Heals after 4 marks.",
  });
  assert.equal(isSame(since("Heals @f1@ health.", "Heals @TotalHeal*100@ health.")), true);
  assert.equal(isSame(since("Deals 40 damage. Slows.", "Deals 40 damage .\nSlows.")), true);
});

test("another ability on the same key, and one more", () => {
  const spirits = {
    ...charm,
    spell: "AhriOld",
    name: "Spirits",
    description: "Three wisps seek foes.",
  };
  const { abilities } = championSince(
    ahri({}, [{ ...charm, shapes: [{ ...charm, spell: "AhriE2", slot: "E" }] }, orb]),
    ahri({}, [spirits]),
    asIs,
  );
  assert.deepEqual(abilities.get("AhriE")?.other, {
    name: "Spirits",
    text: "Three wisps seek foes.",
  });
  assert.equal(abilities.get("AhriQ")?.isNew, true);
});

test("an item", () => {
  const cap = {
    id: 3089,
    name: "Rabadon's Deathcap",
    description: "Increases your Ability Power by 30%.",
    price: 1050,
    priceTotal: 3500,
    stats: { abilityPower: 130 },
  } as unknown as Item;
  const old = { ...cap, priceTotal: 3800, stats: { abilityPower: 120, moveSpeedPercent: 0.05 } };

  assert.deepEqual(thingSince(cap, old, asIs), {
    rows: [
      { what: "price", from: "3800", to: "3500" },
      { what: "abilityPower", from: "120", to: "130" },
      { what: "moveSpeedPercent", from: "5%", to: "" },
    ],
    text: undefined,
    details: undefined,
  });
  assert.deepEqual(thingSince(cap, undefined, asIs), { rows: [], isNew: true });
});

test("times that only one patch's files have are no difference", () => {
  const timed = { ...orb, castTime: 0.25, missiles: [{ speed: 1550 }, { speed: 1550 }] };
  const [now, before] = [ahri({}, [timed]), ahri({}, [orb])];
  now.attack = { castTime: 0.3, missileSpeed: 1750 };
  assert.deepEqual(championSince(now, before, asIs).stats, []);
  assert.deepEqual(championSince(now, before, asIs).abilities.get("AhriQ")?.rows, []);

  const slower = { ...orb, castTime: 0.4, missiles: [{ speed: 1500 }] };
  const old = { ...ahri({}, [slower]), attack: { castTime: 0.35, missileSpeed: 1750 } };
  const { stats, abilities } = championSince(now, old, asIs);
  assert.deepEqual(stats, [{ what: "windup", from: "0.35", to: "0.3" }]);
  assert.deepEqual(abilities.get("AhriQ")?.rows, [
    { what: "castTime", from: "0.4", to: "0.25" },
    { what: "missileSpeed", from: "1500", to: "1550" },
  ]);
});

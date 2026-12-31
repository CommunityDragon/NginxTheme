// The fourth star of a few champions (src/extensions/tftset/state/fourth-star.ts), with a set nobody has heard of.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Champion, FourthStar } from "../../src/extensions/tftset/state/files.ts";

const address = { search: "" };
Object.assign(globalThis, { window: { CD: { lang: "en" } }, location: address });
const { mostStars, mostStarsOfAll, waysOf, withFourStars } = await import(
  "../../src/extensions/tftset/state/fourth-star.ts"
);
const { statsOf } = await import("../../src/extensions/tftset/state/amounts.ts");
const { addressOf, starsInAddress } = await import("../../src/extensions/tftset/state/address.ts");

const t = (key: string) => key;

const HOW = [{ trait: "moonchoir", units: 9, description: "They ascend to 4-star." }];
const TEXT =
  'Deal <magic><number of="Hit">90/135/200</number></magic> for <number of="Time">1.5</number> s.';

const fourth = (change: Partial<FourthStar> = {}): FourthStar => ({
  how: HOW,
  stats: { health: 3276, attackDamage: 150 },
  ability: {
    description: "",
    markup: TEXT.replace("90/135/200", "345"),
    values: { Hit: [345], Time: [1.5] },
  },
  ...change,
});

const UNKNOWN = { attackSpeed: null, armor: null, magicResist: null, range: null };

const champion = (fourthStar?: FourthStar, markup = TEXT) =>
  ({
    key: "pipit",
    stats: { ...UNKNOWN, health: [700, 1260, 2268], attackDamage: [50, 75, 112.5] },
    ability: { markup, values: { Hit: [90, 135, 200], Time: [1.5, 1.5, 1.5] } },
    fourthStar,
  }) as unknown as Champion;

const statOf = (one: Champion, id: string, stars: number) =>
  statsOf(withFourStars(one, stars).stats, stars, t).find((stat) => stat.id === id);

test("a champion without a fourth star stays the same one", () => {
  const plain = champion();
  assert.equal(withFourStars(plain, 3), plain);
  assert.equal(mostStars(plain), 3);
  assert.deepEqual(waysOf([plain]), []);
});

test("the numbers of the fourth star stand behind the three others", () => {
  const { ability, stats } = withFourStars(champion(fourth()), 1);
  assert.deepEqual(stats.health, [700, 1260, 2268, 3276]);
  assert.equal(
    ability.markup,
    'Deal <magic><number of="Hit">90/135/200/345</number></magic> for <number of="Time">1.5</number> s.',
  );
  assert.deepEqual(ability.values.Hit, [90, 135, 200, 345]);
  assert.deepEqual(statOf(champion(fourth()), "health", 4), {
    id: "health",
    name: "stat_health",
    value: "3276",
    aside: "700/1260/2268/3276",
  });
});

test("a number that only the fourth star changes gets one for each star", () => {
  const three = 'Slow by <number of="Slow">15%</number>.';
  const markup = 'Slow by <number of="Slow">30%</number>.';
  const one = champion(fourth({ ability: { description: "", markup, values: {} } }), three);
  assert.equal(
    withFourStars(one, 2).ability.markup,
    'Slow by <number of="Slow">15/15/15/30%</number>.',
  );
});

test("another sentence shows as it is, and only with four stars", () => {
  const markup = 'Deal <number of="Hit">345</number> to everybody.';
  const one = champion(fourth({ ability: { description: "", markup, values: {} } }));
  assert.equal(withFourStars(one, 3).ability.markup, TEXT);
  assert.equal(withFourStars(one, 4).ability.markup, markup);
});

test("what the files do not say of the fourth star is not that of the third", () => {
  const one = champion(fourth({ stats: { health: null, attackDamage: null } }));
  assert.equal(mostStars(one), 4);
  assert.deepEqual(
    [3, 4].map((stars) => statOf(one, "health", stars)?.value),
    ["2268", "–"],
  );
  assert.equal(statOf(one, "health", 4)?.aside, "700/1260/2268");
});

test("without a number or a text for it there is no fourth star to pick", () => {
  const unknown = { description: null, markup: null, values: { Hit: [345] } };
  const one = champion(fourth({ stats: { health: null, attackDamage: null }, ability: unknown }));
  assert.equal(mostStars(one), 3);
  assert.deepEqual(waysOf([one]), []);
});

test("a list offers it when all of its champions have the numbers", () => {
  const unknown = champion(fourth({ stats: { health: null, attackDamage: null } }));
  const bear = { ...champion(), stats: { health: null } } as unknown as Champion;
  const every = champion(fourth());
  assert.deepEqual(
    [[every, bear], [every, champion()], [every, unknown], [bear], []].map(mostStarsOfAll),
    [4, 3, 3, 3, 3],
  );
});

test("each way to it is told once, and leads to its page", () => {
  const byAugment = fourth({ how: [{ augment: "ritual", description: "One is upgraded." }] });
  assert.deepEqual(
    waysOf([champion(fourth()), champion(fourth()), champion(byAugment)]).map(({ to, units }) => [
      to.kind,
      to.key,
      units,
    ]),
    [
      ["traits", "moonchoir", 9],
      ["augments", "ritual", undefined],
    ],
  );
});

test("the address has four stars, and no more", () => {
  assert.equal(
    addressOf({ kind: "champions", key: "pipit" }, { stars: 4 }),
    "?view=tftset&champion=pipit&stars=4",
  );
  const starsOf = (search: string) => {
    address.search = search;
    return starsInAddress();
  };
  assert.deepEqual(["?stars=4", "?stars=5", "?stars=0"].map(starsOf), [4, 1, 1]);
});

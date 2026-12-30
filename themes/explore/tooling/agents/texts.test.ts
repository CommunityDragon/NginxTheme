// The words whose key is put together from the kind of a thing: the check of the texts cannot miss them.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import type { RewardKind } from "../../src/extensions/agents/state/files.ts";
import { PASS_TYPES } from "../../src/extensions/agents/state/passes.ts";
import { WALLS, WEAPON_NUMBERS } from "../../src/extensions/agents/state/weapon-table.ts";

Object.assign(globalThis, { window: { CD: { lang: "en", disabledExtensions: {} } } });
const { KIND_WORDS } = await import("../../src/lib/valorant.ts");

const texts = JSON.parse(
  readFileSync(new URL("../../src/extensions/agents/i18n/en.json", import.meta.url), "utf8"),
);

const REWARDS: RewardKind[] = [
  "skins",
  "buddies",
  "cards",
  "sprays",
  "titles",
  "flex",
  "currencies",
];

/** those that share a page (components/CollectiblePage) or are named on their own */
const NAMED = ["themes", "borders", "maps", "modes", "ranks", "shields", "bundles"] as const;

test("one of each kind has a word", () => {
  const words = [...REWARDS, ...NAMED].map((kind) => KIND_WORDS[kind]);
  assert.deepEqual(
    [...words, ...PASS_TYPES].filter((word) => !texts[`a_${word}`]),
    [],
  );
});

test("what stands in the table of weapons has a name, and so do the words among the numbers", () => {
  const PLACES = ["head", "body", "legs"];
  const names = WEAPON_NUMBERS.map(({ id }) => (PLACES.includes(id) ? id : `n_${id}`));
  const words = [
    ...WALLS.map((wall) => `wallPenetration_${wall}`),
    ...["aim", "burst", "airBurst", "hit"].map((type) => `type_${type}`),
  ];
  assert.deepEqual(
    [...names, ...words].filter((key) => !texts[key]),
    [],
  );
});

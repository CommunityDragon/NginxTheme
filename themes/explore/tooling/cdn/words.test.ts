// The page has a word of its own for every kind of things in the games' tables.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { known } from "../list-library.ts";

const { GAMES } = await import("../../src/extensions/cdn/state/games/games.ts");
const { kindName } = await import("../../src/extensions/cdn/components/words.ts");

const english = JSON.parse(
  readFileSync(new URL("../../src/extensions/cdn/i18n/en.json", import.meta.url), "utf8"),
) as { kinds: Record<string, string> };

test("no kind shows with the word that the links have for it", () => {
  for (const [game, { kinds, doors }] of Object.entries(GAMES)) {
    for (const [name, { label }] of Object.entries({ ...doors, ...kinds })) {
      assert.ok(english.kinds[label ?? name], `${game}: ${label ?? name}`);
    }
  }
});

test("a kind that the service has since yesterday has its word, written out", () => {
  const translate = known("kinds.battle-boost");
  assert.equal(kindName(translate, GAMES.lol, "battle-boost"), "Battle boost");
  assert.equal(kindName(translate, GAMES.lol, "perk"), "text: kinds.rune");
});

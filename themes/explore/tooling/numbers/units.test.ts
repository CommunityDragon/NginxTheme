import assert from "node:assert/strict";
import { test } from "node:test";

Object.assign(globalThis, { window: { CD: { disabledExtensions: {} } } });
const { atLevel, campLink, matchesUnit } = await import(
  "../../src/extensions/numbers/state/units.ts"
);
const { urlOf } = await import("../../src/extensions/search/state/pages.ts");
const { hasUnits, unitIcon } = await import("../../src/lib/league-units.ts");

test("units have their own first patch, search terms and map positions", () => {
  assert.equal(hasUnits("lol/8.1"), false);
  assert.equal(hasUnits("lol/8.2"), true);
  assert.equal(hasUnits("lol/10.1"), true);
  assert.equal(hasUnits("lol/pbe"), true);
  assert.equal(hasUnits("tft/19.1"), false);
  const unit = {
    id: "peak_fox",
    key: "Peak_Fox",
    name: "Eisfuchs",
    englishName: "Frost Fox",
    kind: "monster",
    maps: [77],
    stats: { health: 711 },
    circle: "fox.png",
  };
  for (const word of ["fuchs", "frost", "peak_fox"]) {
    assert.ok(matchesUnit(unit, word));
  }
  assert.equal(unitIcon(unit), "fox.png");
  assert.equal(
    urlOf("lol/8.2", { kind: "unit", key: unit.id, name: unit.name }),
    "/lol/8.2/?view=numbers&unit=peak_fox",
  );
  assert.match(
    campLink("lol/latest", { map: 77, id: "camp/den", position: [17, 32], version: "snow" }),
    /map77\/\?view=map#at=17,32&map=map77\/snow/,
  );
});

test("only stated growth affects stats", () => {
  const stats = {
    health: 711,
    healthPerLevel: 13,
    armor: 22,
    attackSpeed: 0.6,
    attackSpeedRatio: 0.5,
    attackSpeedPerLevel: 2,
  };
  assert.equal(atLevel(stats, "health", 1), 711);
  assert.equal(atLevel(stats, "health", 4), 750);
  assert.equal(atLevel(stats, "armor", 4), 22);
  assert.equal(atLevel(stats, "attackSpeed", 3), 0.62);
});

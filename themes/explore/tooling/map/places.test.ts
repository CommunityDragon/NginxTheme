// The places of a map that one can fly to, and the mark of a position in the address (src/extensions/map/state).
import assert from "node:assert/strict";
import { test } from "node:test";
import { picksHash, readPicks } from "../../src/extensions/map/state/address.ts";

Object.assign(globalThis, { window: { CD: { lang: "de", disabledExtensions: {} } } });
const { namePlaces, rankOfPlace } = await import("../../src/extensions/map/state/places.ts");

/** a text is its own name, with what is put into it */
const t = (key: string, values?: Record<string, unknown>) =>
  [key, ...Object.values(values ?? {})].join(" ");
const names = { monsters: { SRU_Baron: "Baron Nashor", SRU_Red: "Roter Buff" }, lang: "de" };

const place = (kind: string, id: string, more = {}) => ({
  id: `${kind}/${id}`,
  kind,
  name: null,
  team: null,
  lane: null,
  tier: null,
  position: [100, 200],
  ...more,
});

const shown = (...list: ReturnType<typeof place>[]) =>
  namePlaces(list, names, t).map(({ side, name }) => `${side}: ${name}`);

test("towers have their row and their lane, those of the nexus a number", () => {
  assert.deepEqual(
    shown(
      place("tower", "a", { team: 200, lane: "top", tier: "outer" }),
      place("tower", "b", { team: 100, lane: "mid", tier: "nexus" }),
      place("tower", "c", { team: 100, lane: "mid", tier: "nexus" }),
      place("spawn", "d", { team: 100 }),
      place("plant", "e"),
    ),
    [
      "blueSide: spawn",
      "redSide: towerOuter · top",
      "blueSide: towerNexus 1",
      "blueSide: towerNexus 2",
    ],
  );
});

test("a map with one lane does not say which", () => {
  assert.deepEqual(shown(place("inhibitor", "a", { team: 100, lane: "mid", tier: "inhibitor" })), [
    "blueSide: inhibitor",
  ]);
});

test("a camp has the name of its first monster, and the side from its own name", () => {
  assert.deepEqual(
    shown(
      place("camp", "chaos-red", { monsters: [{ key: "SRU_Red" }] }),
      place("camp", "neutral-baron", { monsters: [{ key: "SRU_Baron" }] }),
      place("camp", "relic", { monsters: [{ key: "HA_AP_HealthRelic" }] }),
      place("camp", "new", { name: "Voidling", monsters: [{ key: "SRU_New" }] }),
    ),
    ["redSide: Roter Buff", "neutral: Baron Nashor", "neutral: healthRelic", "neutral: Voidling"],
  );
});

test("the starts of an arena have the numbers that they have in the game", () => {
  assert.deepEqual(shown(place("spawn", "spawnlocator7"), place("island", "islandlocator2")), [
    "neutral: start 7",
    "neutral: island 2",
  ]);
});

test("a place is in the viewer's space", () => {
  const [{ x, y, z }] = namePlaces([place("shop", "a", { team: 100, height: 50 })], names, t);
  assert.deepEqual([x, y, z], [-100, 50, 200]);
});

test("two numbers in the address are a position: a mark, seen from close by", () => {
  const { stand, mark } = readPicks("#at=9866,4414");
  assert.deepEqual(mark, { x: -9866, z: 4414 });
  assert.deepEqual([stand?.x, stand?.z], [-9866, 4414]);
  assert.ok(stand && stand.distance < 5000);
});

test("the mark stays in the address when the camera has moved", () => {
  const hash = "#at=9000,4000,3000,10,45&mark=9866,4414";
  const picks = readPicks(hash);
  assert.deepEqual(picks.mark, { x: -9866, z: 4414 });
  assert.equal(picks.stand?.distance, 3000);
  assert.equal(picksHash({ ...picks, layers: {} }), hash);
});

test("a position that is no numbers is none", () => {
  for (const hash of ["", "#at=", "#at=1,b", "#at=1,2,3", "#mark=1"]) {
    const { stand, mark } = readPicks(hash);
    assert.deepEqual([stand, mark], [undefined, undefined], hash);
  }
});

test("over the map the camps get their names first, those of nobody's before a side's", () => {
  const ids = ["tower/blue/mid/outer", "camp/order-red", "shop/red", "camp/baron", "portal/new"];
  const order = ids
    .map((id) => ({ id, side: id === "camp/baron" ? ("neutral" as const) : ("blueSide" as const) }))
    .sort((one, other) => rankOfPlace(one) - rankOfPlace(other));
  assert.deepEqual(
    order.map(({ id }) => id),
    ["camp/baron", "camp/order-red", "tower/blue/mid/outer", "shop/red", "portal/new"],
  );
});

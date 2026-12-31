// The page of VALORANT's maps and 2XKO's stages: its address, its lists, the ways to it, and moving about.
import assert from "node:assert/strict";
import { test } from "node:test";
import { signal } from "@preact/signals";
import "../list-library.ts";
import maps from "../../src/extensions/map/manifest.ts";
import type { Floors } from "../../src/extensions/map/state/world/floors.ts";
import type { ListedWorld, WorldWords } from "../../src/extensions/map/state/world/games.ts";
import type { Stick } from "../../src/extensions/map/state/world/walk.ts";
import models from "../../src/extensions/models/manifest.ts";
import type { Translate } from "../../src/lib/dict.ts";

const { readAddress, writeAddress } = await import(
  "../../src/extensions/map/state/world/address.ts"
);
const { worldGameOf } = await import("../../src/extensions/map/state/world/games.ts");
const { groupsOf } = await import("../../src/extensions/map/state/world/maps.ts");
const { landAt, openTurn } = await import("../../src/extensions/map/state/world/landing.ts");
const { footNear, footOf } = await import("../../src/extensions/map/state/world/callouts.ts");
const { createGlide } = await import("../../src/extensions/map/state/world/glide.ts");
const { pointOf, rankOf } = await import("../../src/extensions/map/state/world/labels.ts");
const { createWalk, EYES, shotOf } = await import("../../src/extensions/map/state/world/walk.ts");
const { hasMaps, isMap, mapPageUrl } = await import("../../src/lib/models-url.ts");
const { viewFrom } = await import("../../src/lib/scene/view.ts");
Object.assign(globalThis, { matchMedia: () => ({ matches: false }) });

const RADIANS = Math.PI / 180;
const { signal: forever } = new AbortController();

const world = (key: string, more: Partial<ListedWorld> = {}): ListedWorld => ({
  key,
  id: key,
  name: key,
  file: `${key}.glb`,
  bytes: 1,
  camera: { position: [0, 60, -30], target: [0, 0, 0] },
  ...more,
});

/** a text by its key */
const t = ((key: string) => key) as Translate;
const near = (value: number, wanted: number) =>
  assert.ok(Math.abs(value - wanted) < 1e-3, `${value} is not ${wanted}`);

// ---- the address ----

test("the address has the map in its query, and in the hash where the camera is", () => {
  const read = (address: string) => {
    const { search, hash } = new URL(address, "https://example.com/val/latest/");
    return readAddress({ search, hash });
  };
  assert.deepEqual(read("?view=map"), { map: "", spot: undefined, eyes: undefined });
  assert.equal(read("?view=map&map=Ascent").map, "ascent");
  assert.equal(read("?view=map&map=../../secret").map, "");

  const above = "?view=map&map=ascent#at=56.4,3.2,19.9,128.9,168,62";
  assert.deepEqual(read(above).spot?.target, [56.4, 3.2, 19.9]);
  near(read(above).spot?.turn ?? 0, 168 * RADIANS);
  assert.equal(writeAddress(read(above)), above);

  const walking = "?view=map&map=ascent#eyes=20.1,5.6,8,240,-4";
  assert.deepEqual(read(walking).eyes?.place, [20.1, 5.6, 8]);
  assert.equal(writeAddress(read(walking)), walking);
  // half a place is none
  assert.equal(read("?view=map#at=1,2,3").spot, undefined);
  assert.equal(read("?view=map#eyes=1,2,x,4,5").eyes, undefined);
});

test("a camera that turned round often has a short address", () => {
  const eyes = { place: [0, 0, 0], turn: -10 * RADIANS, tilt: 0 };
  assert.equal(writeAddress({ map: "", eyes }), "?view=map#eyes=0,0,0,350,0");
  assert.match(writeAddress({ map: "", eyes: { ...eyes, turn: 725 * RADIANS } }), /,5,0$/);
});

// ---- the lists ----

test("VALORANT's maps are under the headings that players know", () => {
  const worlds = [
    ...["ascent", "plummet", "hurm_alley", "skirmish_1", "duel_heady", "npev2", "adraft"],
    ...["poveglia", "povegliav2"],
  ].map((key) => world(key, key.startsWith("poveglia") ? { name: "The Range" } : {}));
  const missing = world("triad", { file: null });
  // the list says of a map to practise on, and of one that no page has heard of, that they stand apart
  const apart = ["adraft", "npev2", "poveglia", "povegliav2"].map(
    (key) => [key, { name: key.replace("v2", ""), picture: null, isApart: true }] as const,
  );
  const names = new Map<string, WorldWords>([
    ["ascent", { name: "Aufstieg", picture: "maps/ascent.png", isApart: false }],
    ...apart,
  ]);
  const known = { names, lang: undefined };
  const groups = groupsOf(worldGameOf("val/latest"), "val/latest", [...worlds, missing], known, t);

  assert.deepEqual(
    groups.map(({ name, maps }) => [name, maps.map(({ id }) => id)]),
    [
      ["standard", ["ascent", "plummet"]],
      ["team", ["hurm_alley"]],
      ["skirmish", ["duel_heady", "skirmish_1"]],
      ["other", ["adraft", "npev2", "poveglia", "povegliav2"]],
    ],
  );
  const [ascent] = groups[0].maps;
  assert.equal(ascent.name, "Aufstieg");
  assert.match(ascent.picture, /^\/val\/latest\/.*maps\/ascent\.png$/);
  // two of one name say which one they are
  assert.deepEqual(
    groups[3].maps.map(({ note }) => note),
    [undefined, undefined, "poveglia", "povegliav2"],
  );
});

test("2XKO's stages are one list, and a version without files has none", () => {
  const game = worldGameOf("2xko/latest");
  const none = { names: new Map(), lang: undefined };
  const groups = groupsOf(
    game,
    "2xko/latest",
    [world("tav_tavern"), world("str_streets")],
    none,
    t,
  );
  assert.deepEqual(
    groups.map(({ name, maps }) => [name, maps.length]),
    [["stages", 2]],
  );
  assert.deepEqual(groupsOf(game, "2xko/latest", [], none, t), []);
});

// ---- the ways to it ----

test("the versions with maps have links to them", () => {
  for (const version of ["val/latest", "val/13.11.00.6022148", "2xko/latest", "2xko/1.3.3"]) {
    assert.equal(hasMaps(version), true, version);
  }
  for (const version of [
    "val/13.10.00.1",
    "2xko/1.3.2",
    "tft/latest",
    "lor/latest",
    "lol/latest",
  ]) {
    assert.equal(hasMaps(version), false, version);
  }
  assert.equal(mapPageUrl("val/latest", "ascent"), "/val/latest/?view=map&map=ascent");

  const { CD } = window;
  Object.assign(CD.disabledExtensions, { map: true });
  assert.equal(hasMaps("val/latest"), false);
  Object.assign(CD.disabledExtensions, { map: false });
});

test("a map is known by the version's list, also one that is new", async () => {
  const { fetch: before } = globalThis;
  const models = [
    { key: "ascent", file: "ascent.glb" },
    { key: "brandnew", file: "brandnew.glb" },
  ];
  globalThis.fetch = (async (url: string) => {
    assert.equal(url, "/val/latest/cdragon/models/maps.json");
    return Response.json({ models: [...models, { key: "unmade" }] });
  }) as typeof fetch;
  try {
    for (const key of ["ascent", "brandnew", "BrandNew"]) {
      assert.equal(await isMap("val/latest", key), true, key);
    }
    for (const key of ["ak_dragon", "unmade", ""]) {
      assert.equal(await isMap("val/latest", key), false, key);
    }
    assert.equal(await isMap("tft/latest", "ascent"), false);
  } finally {
    globalThis.fetch = before;
  }
});

test("the files of both have the button of the models", () => {
  const actionOf = (file: string) =>
    [...maps.contributes.fileActions, ...models.contributes.fileActions].find(({ match }) =>
      new RegExp(match, "i").test(file),
    )?.href;
  for (const key of ["ascent", "brandnew", "ak_dragon"]) {
    assert.equal(actionOf(`${key}.glb`), "../../?view=models&model={1}", key);
  }
  assert.equal(actionOf("room.mapgeo"), "?view=map&file={name}");
});

// ---- moving about ----

/** an element that has keys and is as large as this */
const pad = () =>
  Object.assign(new EventTarget(), {
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }),
    setPointerCapture() {},
    clientWidth: 400,
    clientHeight: 400,
  }) as unknown as HTMLElement;

const press = (element: HTMLElement, type: string, more: object) => {
  const event = Object.assign(new Event(type, { cancelable: true }), more);
  element.dispatchEvent(event);
  return event.defaultPrevented;
};

function walker() {
  const element = pad();
  const left: string[] = [];
  const walk = createWalk(element, {
    stick: signal<Stick | undefined>(undefined),
    redraw() {},
    onRest: () => left.push("rest"),
    onLeave: () => left.push("leave"),
    signal: forever,
  });
  walk.setGround({ low: [-10, 0, -10], high: [10, 5, 10] }, undefined);
  walk.stand({ place: [0, EYES, 0], turn: 0, tilt: 0 });
  const go = (seconds: number) => {
    for (let passed = 0; passed < seconds; passed += 0.02) {
      walk.move(0.02);
    }
    return walk.eyes().place;
  };
  return { element, walk, go, left };
}

test("the keys walk where the eyes look, and not out of the map", () => {
  const { element, walk, go, left } = walker();
  assert.equal(press(element, "keydown", { code: "KeyW", key: "w" }), true);
  const [x, y, z] = go(1);
  near(x, 0);
  near(y, EYES);
  assert.ok(z < -4 && z > -6, `${z}`);
  near(go(5)[2], -10);

  press(element, "keyup", { code: "KeyW", key: "w" });
  go(2);
  assert.equal(walk.move(0.02), false);
  assert.deepEqual(left, ["rest"]);
  press(element, "keydown", { key: "Escape", code: "Escape" });
  assert.deepEqual(left, ["rest", "leave"]);
});

test("the keys of the browser and the page stay theirs", () => {
  const { element, go } = walker();
  assert.equal(press(element, "keydown", { code: "KeyW", key: "w", ctrlKey: true }), false);
  assert.equal(press(element, "keydown", { code: "Slash", key: "/" }), false);
  assert.deepEqual(go(1), [0, EYES, 0]);
  // a key that is down when the focus goes elsewhere is up
  press(element, "keydown", { code: "KeyD", key: "d" });
  press(element, "focusout", {});
  assert.deepEqual(go(1), [0, EYES, 0]);
});

test("the feet follow the ground, and stay where there is none", () => {
  const { element, walk, go } = walker();
  /** flat, then a step, then nothing */
  const under = (_x: number, z: number) => {
    const height = z < -2 ? 0.5 : 0;
    return z < -5 ? undefined : height;
  };
  const floors = { under } as unknown as Floors;
  walk.setGround({ low: [-10, 0, -10], high: [10, 5, 10] }, floors);
  press(element, "keydown", { code: "ArrowUp", key: "ArrowUp" });
  go(3);
  near(walk.eyes().place[1], 0.5 + EYES);
});

test("one comes down where the most is to be seen, and not in a corner", () => {
  const floors: Floors = {
    under: () => 2,
    closest: () => 2,
    usual: 2,
    // a wall all around the place itself; beside it the view goes to where x grows
    view([x], turn, most) {
      const far = Math.sin(turn) < -0.9 ? most : 3;
      return Math.abs(x) < 1 ? 1 : far;
    },
  };
  const { place, turn } = landAt([0, 2, 0], floors);
  assert.ok(Math.abs(place[0]) >= 1);
  near(place[1], 2 + EYES);
  assert.ok(Math.sin(turn) < -0.9);
  assert.ok(openTurn(floors, [0, 2, 0]).far < 2);
  // who says where to look looks there, and without floors one stands on the callout
  near(landAt([0, 2, 0], floors, 1).turn, 1);
  assert.deepEqual(landAt([4, 2, 5], undefined).place, [4, 2 + EYES, 5]);
  // a place inside a crate, or under the sand: up to what is above it
  const sand: Floors = {
    ...floors,
    closest: () => 5,
    view: ([, y], _, most) => (y > 5 ? most : 1),
  };
  assert.deepEqual(landAt([0, 2, 0], sand).place, [0, 5 + EYES, 0]);
  // and where there is nothing to see anywhere one is at the callout all the same
  assert.deepEqual(landAt([0, 2, 0], { ...floors, view: () => 1 }).place, [0, 2 + EYES, 0]);
});

test("a callout on the roof over its place leads to the ground, and nobody starts on a pillar", () => {
  const place = (name: string, x: number, y: number) => ({ name, position: [x, y, 0] });
  const places = [
    place("Mid Pillar", 1, 12),
    place("A Link", 30, 26),
    ...[-20, -12, 10, 20, 40, 50].map((x) => place(`At ${x}`, x, 5)),
  ];
  const [pillar, link, ground] = places;
  assert.deepEqual(footOf(pillar, places), [1, 12, 0]);
  assert.deepEqual(footOf(link, places), [30, 5, 0]);
  assert.deepEqual(footOf(ground, places), [-20, 5, 0]);
  assert.deepEqual(footNear(places, 29, 3), [30, 5, 0]);
  assert.equal(footNear([], 0, 0), undefined);

  // the pillar is the closest to the middle of the map
  assert.equal(worldGameOf("val/latest").entranceOf(world("foxtrot", { places })).x, 10);
  // two callouts do not say which of them is the odd one
  assert.deepEqual(footOf(link, [link, ground]), [30, 26, 0]);
});

test("the camera glides from above to the ground", () => {
  const from = { target: [0, 0, 0], turn: 0, tilt: 1.5, distance: 100, angle: 0.9, aspect: 1 };
  const goal = shotOf({ place: [20, EYES, 0], turn: 6.2, tilt: 0 }, 1, 500);
  const glide = createGlide(from);
  const start = viewFrom(glide(0, goal) ?? goal);
  near(start.eye[1], viewFrom(from).eye[1]);

  const middle = glide(0.45, goal);
  assert.ok(middle && middle.target[1] < 60 && middle.target[1] > 40);
  // the short way round
  assert.ok(middle && middle.turn < 0);
  assert.equal(glide(1, goal), undefined);
});

test("a stage is seen from the front, with the width that the game has", () => {
  const camera = { position: [0, 1.2, -4], target: [0, 1.2, 0], fieldOfView: 65 };
  const stage = world("tav_tavern", { camera });
  const element = pad();
  const overview = worldGameOf("2xko/latest").openOverview(element, {
    redraw() {},
    signal: forever,
  });
  overview.open(stage, undefined);
  const { angle, turn, distance } = overview.shot(16 / 9);
  near(2 * Math.atan(Math.tan(angle / 2) * (16 / 9)), 65 * RADIANS);
  near(Math.abs(turn), Math.PI);
  near(distance, 4);

  // nobody gets behind it, or far away from it
  const behind = { target: [90, 90, 90], distance: 500, turn: 0, tilt: 1.5 };
  overview.open(stage, behind);
  const spot = overview.spot();
  assert.ok(spot && Math.cos(spot.turn) < 0);
  assert.ok(spot && spot.distance < 10 && Math.hypot(...spot.target) < 10);
  overview.reset();
  assert.equal(overview.spot(), undefined);
});

test("a map of VALORANT is seen from above, from where its list says", () => {
  const map = world("ascent", { places: [{ name: "A Site", position: [10, 1, 10] }] });
  const wide = Object.assign(pad(), { clientWidth: 600 });
  const overview = worldGameOf("val/latest").openOverview(wide, { redraw() {}, signal: forever });
  overview.open(map, undefined);
  const [, height, back] = viewFrom(overview.shot(1.5)).eye;
  near(height, 60);
  near(back, -30);
  assert.equal(overview.spot(), undefined);
});

// ---- the names of the places ----

test("a place has its name in the visitor's language, and keeps the English one", () => {
  const map = world("ascent", {
    places: [
      { name: "A Garden", position: [1, 2, 3] },
      { name: "Mid Oval", position: [4, 5, 6] },
    ],
  });
  const words = new Map([
    ["ascent", { name: "亚海悬城", picture: null, places: new Map([["A Garden", "A区 花园"]]) }],
  ]);
  const list = groupsOf(
    worldGameOf("val/latest"),
    "val/latest",
    [map],
    { names: words, lang: undefined },
    t,
  );
  assert.deepEqual(list[0].maps[0].world.places, [
    { name: "A区 花园", english: "A Garden", position: [1, 2, 3], lang: undefined },
    // one that the version has no other word for
    { name: "Mid Oval", position: [4, 5, 6], lang: "en" },
  ]);
  // where a round is won matters more than a garden, in every language
  assert.ok(
    rankOf({ name: "A区 部署区", english: "A Site" }) <
      rankOf({ name: "A区 花园", english: "A Garden" }),
  );
});

test("a name stands over its place, and those that matter most come first", () => {
  const above = { target: [0, 2, 0], turn: 0, tilt: 1.5, distance: 50, angle: 0.6, aspect: 1 };
  const { viewProjection } = viewFrom(above);
  const [left, top] = pointOf(viewProjection, [0, 0, 0], [400, 400]) ?? [];
  near(left, 200);
  near(top, 200);
  const [right] = pointOf(viewProjection, [5, 0, 0], [400, 400]) ?? [];
  assert.ok(right > 200);
  // behind the camera there is nothing to write on
  assert.equal(pointOf(viewProjection, [0, 90, 0], [400, 400]), undefined);

  const order = ["Mid Top", "Attacker Side Spawn", "B Site"]
    .map((name) => ({ name, position: [] }))
    .sort((one, other) => rankOf(one) - rankOf(other));
  assert.deepEqual(
    order.map(({ name }) => name),
    ["B Site", "Attacker Side Spawn", "Mid Top"],
  );
});

// What stands on a map (src/extensions/map/state): finding it in the map's file, and when it is drawn.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createClock } from "../../src/extensions/map/state/clock.ts";
import { readRules, whoStands } from "../../src/extensions/map/state/layers.ts";
import { type Placement, readPlacements } from "../../src/extensions/map/state/placements.ts";
import { sightOf } from "../../src/extensions/map/state/sight.ts";
import { MIRROR, multiply } from "../../src/lib/scene/matrix.ts";
import { viewFrom } from "../../src/lib/scene/view.ts";

/** a place as the game writes it: the last of its four rows is where it is */
const placed = (x: number, y: number, z: number) => ({
  transform: [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [x, y, z, 1],
  ],
});

/** a turret or a monster */
const unit = (name: string, skin: number, place: number[], more = {}) => ({
  ...placed(place[0], place[1], place[2]),
  Character: {
    CharacterRecord: `Characters/${name}/CharacterRecords/Root`,
    Skin: `Characters/${name}/Skins/Skin${skin}`,
  },
  __type: "{ad65d8c4}",
  ...more,
});

const mapOf = (...items: object[]) => ({
  "Maps/Chunk": {
    items: Object.fromEntries(items.map((item, i) => [`{0000000${i}}`, item])),
    __type: "MapPlaceableContainer",
  },
});

const names = (placements: Placement[]) =>
  placements.map(({ character, skin }) => `${character} ${skin}`);

test("turrets, props and animals are found, banners and triggers are not", () => {
  const found = readPlacements(
    mapOf(
      unit("Turret", 3, [100, 20, 300]),
      {
        ...placed(1, 2, 3),
        PropName: "TFT_YuumiCat_Props",
        SkinID: 9,
        IdleAnimationName: "idle01",
        mVisibilityFlags: 64,
        __type: "MapAnimatedProp",
      },
      { ...placed(4, 5, 6), name: "LevelProp_sru_snail3", type: 10, __type: "GdsMapObject" },
      { ...placed(4, 5, 6), name: "LevelProp_srx_banner_a1", type: 10, __type: "GdsMapObject" },
      { ...placed(4, 5, 6), name: "LevelProp_sru_snail4", type: 9, __type: "GdsMapObject" },
      { ...placed(4, 5, 6), name: "Spawn", __type: "MapLocator" },
    ),
  );

  assert.deepEqual(names(found), ["turret 3", "tft_yuumicat_props 9", "sru_snail 0"]);
  const [turret, cat] = found;
  assert.deepEqual([...turret.world.subarray(12)], [100, 20, 300, 1]);
  assert.equal(turret.layers, 255);
  assert.deepEqual([cat.idle, cat.layers], ["idle01", 64]);
});

test("each layer has its own dragon in the pit, and the baron has his to himself", () => {
  const found = readPlacements(
    mapOf(
      unit("sru_dragon_fire", 0, [0, 0, -1300]),
      unit("sru_dragon_water", 0, [500, 0, -1300]),
      unit("sru_dragon_elder", 0, [900, 0, -1300]),
      unit("sru_dragon_prop", 0, [50, 0, 50]),
      unit("SRU_Baron", 0, [5000, 0, 10000]),
      unit("SRU_RiftHerald", 0, [5000, 0, 10000]),
      { ...placed(9838, -82, 4398), name: "DragonCamp", __type: "{d178749c}" },
    ),
  );
  const standing = (layer: number) =>
    names(found.filter(whoStands(new Map(), { layer, pit: 1 }))).sort();

  assert.deepEqual(standing(1), ["sru_baron 0", "sru_dragon_fire 0", "sru_dragon_prop 0"]);
  assert.deepEqual(standing(8), ["sru_baron 0", "sru_dragon_prop 0", "sru_dragon_water 0"]);
  assert.deepEqual(standing(4), ["sru_baron 0", "sru_dragon_prop 0"]);
  const dragon = found.find(({ character }) => character === "sru_dragon_water");
  assert.deepEqual([...(dragon?.world.subarray(12) ?? [])], [9838, -82, 4398, 1]);
});

test("a map with the herald alone keeps it", () => {
  assert.deepEqual(names(readPlacements(mapOf(unit("SRU_RiftHerald", 0, [0, 0, 0])))), [
    "sru_riftherald 0",
  ]);
});

test("a figure follows its rule", () => {
  const rules = readRules({
    "{0000abcd}": { DefaultVisible: false, __type: "{e07edfa4}" },
  });
  const [hidden] = readPlacements(
    mapOf(unit("Turret", 0, [0, 0, 0], { VisibilityController: "{0000abcd}" })),
  );
  assert.equal(whoStands(rules, { layer: 1, pit: 1 })(hidden), false);
  assert.equal(whoStands(new Map(), { layer: 1, pit: 1 })(hidden), true);
});

test("what is behind the camera is not seen", () => {
  const { viewProjection } = viewFrom({
    target: [0, 0, 0],
    turn: 0,
    tilt: 0.5,
    distance: 1000,
    angle: 0.6,
    aspect: 1.5,
  });
  const isSeen = sightOf(multiply(viewProjection, MIRROR));
  const boxAt = (x: number, y: number, z: number) => ({
    low: [x - 10, y - 10, z - 10],
    high: [x + 10, y + 10, z + 10],
  });
  assert.equal(isSeen(boxAt(0, 0, 0)), true);
  assert.equal(isSeen(boxAt(0, 0, 5000)), false);
  assert.equal(isSeen(boxAt(9000, 0, 0)), false);
});

// ---- when it is drawn ----

/** a page's frames, one every `step` ms, run by hand */
function withFrames(run: (play: (count: number, step: number) => void) => void) {
  const waiting: FrameRequestCallback[] = [];
  let now = 1000;
  const page = globalThis as Partial<typeof globalThis>;
  page.requestAnimationFrame = (callback) => waiting.push(callback);
  page.cancelAnimationFrame = () => {
    waiting.length = 0;
  };
  run((count, step) => {
    for (let i = 0; i < count; i += 1) {
      now += step;
      for (const callback of waiting.splice(0)) {
        callback(now);
      }
    }
  });
  delete page.requestAnimationFrame;
  delete page.cancelAnimationFrame;
}

test("a still map is drawn once, a lively one 30 times a second", () => {
  withFrames((play) => {
    let drawn = 0;
    let isLively = false;
    const count = () => {
      drawn += 1;
      return false;
    };
    const clock = createClock({ draw: count, isLively: () => isLively, ease: () => false });
    clock.redraw();
    play(60, 1000 / 60);
    assert.equal(drawn, 1);

    isLively = true;
    drawn = 0;
    clock.redraw();
    play(60, 1000 / 60);
    assert.ok(drawn >= 29 && drawn <= 32, `${drawn} pictures in a second`);
    assert.ok(Math.abs(clock.seconds() - 1) < 0.05, `${clock.seconds()} s`);
  });
});

test("the camera gets every frame, and a slow computer keeps the figures still", () => {
  withFrames((play) => {
    let drawn = 0;
    let isFlying = true;
    const count = () => {
      drawn += 1;
      return isFlying;
    };
    const clock = createClock({ draw: count, isLively: () => true, ease: () => false });
    clock.redraw();
    play(60, 1000 / 60);
    assert.equal(drawn, 60);

    isFlying = false;
    play(40, 200);
    drawn = 0;
    play(40, 200);
    assert.equal(drawn, 0);
  });
});

test("a slow computer gets less to draw before everything stands still", () => {
  withFrames((play) => {
    let eased = 0;
    const ease = () => {
      eased += 1;
      return eased < 3;
    };
    const clock = createClock({ draw: () => false, isLively: () => true, ease });
    clock.redraw();
    play(25, 200);
    assert.equal(eased, 2);
    const before = clock.seconds();
    play(5, 200);
    assert.ok(clock.seconds() > before, "it goes on with less");

    play(40, 200);
    assert.equal(eased, 3);
    const last = clock.seconds();
    play(20, 20);
    assert.equal(clock.seconds(), last);
  });
});

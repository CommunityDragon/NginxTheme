// The effects of a map (src/extensions/map/state): finding them in the map's file, and which of them play.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createEffectStage } from "../../src/extensions/map/state/effects.ts";
import {
  readMasks,
  readPlacedEffects,
  scaleOf,
} from "../../src/extensions/map/state/placed-effects.ts";
import type { BinJson } from "../../src/lib/character/skin.ts";
import { readEffect } from "../../src/lib/effects/definition.ts";
import { reachOf } from "../../src/lib/effects/reach.ts";
import { advance, startEffect } from "../../src/lib/effects/simulation.ts";
import { identity, placeAt } from "../../src/lib/effects/space.ts";
import type { Downloads } from "../../src/lib/scene/downloads.ts";
import { inLine } from "../../src/lib/scene/in-line.ts";
import { viewFrom } from "../../src/lib/scene/view.ts";
import { machineFor } from "../../src/lib/tiles/machines.ts";

/** an effect of one flat particle that stays */
const effectOf = (size: number, more = {}) => ({
  complexEmitterDefinitionData: [
    {
      emitterName: "One",
      isSingleParticle: true,
      particleLifetime: { constantValue: -1 },
      birthScale0: { constantValue: [size, size, size] },
      texture: "glow.tex",
      ...more,
    },
  ],
  __type: "VfxSystemDefinitionData",
});

const placed = (system: string, [x, y, z]: number[], more = {}) => ({
  transform: [
    [1, 0, 0, 0],
    [0, 1, 0, 0],
    [0, 0, 1, 0],
    [x, y, z, 1],
  ],
  system,
  __type: "MapParticle",
  ...more,
});

const mapOf = (definitions: Record<string, unknown>, ...items: object[]) => ({
  ...definitions,
  "Maps/Chunk": {
    items: Object.fromEntries(items.map((item, i) => [`{0000000${i}}`, item])),
    __type: "MapPlaceableContainer",
  },
});

test("the effects that play from the start are found, with their layers, size and tint", () => {
  const { placed: found, definitions } = readPlacedEffects(
    mapOf(
      { Fire: effectOf(10), Material: { __type: "StaticMaterialDef" } },
      placed("Fire", [1, 2, 3], { mVisibilityFlags: 8, colorModulate: [1, 0.5, 0.5, 1] }),
      {
        ...placed("Fire", [0, 0, 0]),
        transform: [
          [4, 0, 0, 0],
          [0, 4, 0, 0],
          [0, 0, 4, 0],
          [0, 0, 0, 1],
        ],
      },
      placed("Fire", [0, 0, 0], { Transitional: true }),
      placed("Fire", [0, 0, 0], { startDisabled: true }),
      placed("Fire", [0, 0, 0], { AttachToCamera: true }),
      placed("Fire", [0, 0, 0], { groupName: "RUNETIMER_CHAOS_MID" }),
      { ...placed("Fire", [0, 0, 0]), __type: "MapLocator" },
    ),
  );
  assert.equal(found.length, 2);
  assert.deepEqual([...found[0].world.subarray(12)], [1, 2, 3, 1]);
  assert.deepEqual([found[0].layers, found[1].layers], [8, 255]);
  assert.deepEqual(found[0].tint, [1, 0.5, 0.5, 1]);
  assert.deepEqual(found.map(scaleOf), [1, 4]);
  assert.deepEqual(Object.keys(definitions), ["Fire"]);
});

test("an arena's effects show in the version they belong to", () => {
  const named = { StencilReferenceId: "{0d0be728}" };
  const { placed: found, definitions } = readPlacedEffects(
    mapOf(
      {
        Before: effectOf(10, { stencilMode: 3, ...named }),
        After: effectOf(10, { stencilMode: 2, ...named }),
        Always: effectOf(10),
        Sign: effectOf(10, { stencilMode: 1, stencilRef: 7 }),
        OnSign: effectOf(10, { stencilMode: 2, stencilRef: 7 }),
      },
      ...["Before", "After", "Always", "Sign", "OnSign"].map((name) => placed(name, [0, 0, 0])),
    ),
  );
  const canShow = readMasks(definitions);
  const shownAt = (written: number) =>
    found.filter((effect) => canShow(effect, written)).map(({ system }) => system);

  // an effect writes the 7 itself, so what looks for it may show in any version
  assert.deepEqual(shownAt(0), ["Before", "Always", "Sign", "OnSign"]);
  assert.deepEqual(shownAt(0x0d0be728), ["After", "Always", "Sign", "OnSign"]);
});

test("an effect reaches as far as its farthest particle and that one's size", () => {
  const effect = readEffect(
    effectOf(20, { EmitterPosition: { constantValue: [300, 0, 0] } }) as object,
  );
  const place = placeAt(identity());
  const context = { effectOf: () => undefined, jointOf: () => undefined };
  const run = startEffect(effect, place, context, { scale: 2 });
  advance(run, 0.1, place);
  const none = { image: () => undefined, mesh: () => undefined, skinned: () => undefined };
  const reach = reachOf(run, none);
  assert.ok(reach >= 340 && reach < 360, `${reach}`);
});

// ---- which of them play ----

/** files that never come */
const NO_FILES = {
  bytes: () => new Promise(() => {}),
  json: () => new Promise(() => {}),
  signal: new AbortController().signal,
} as unknown as Downloads;

const view = viewFrom({
  target: [0, 0, 0],
  turn: Math.PI,
  tilt: 1,
  distance: 2000,
  angle: 0.6,
  aspect: 1.5,
});

/** a graphics card that takes everything and shows nothing */
const NO_CARD = new Proxy({} as WebGL2RenderingContext, {
  get: (_, name) => (/^[A-Z0-9_]+$/.test(String(name)) ? 1 : () => ({})),
});

function play(bin: Record<string, unknown>) {
  const stage = createEffectStage(NO_CARD, {
    root: "/",
    effects: readPlacedEffects(bin),
    downloads: NO_FILES,
    allowance: machineFor({ isSoftware: false, isPhone: false }).allowance,
    onFile: () => undefined,
  });
  const draw = (seconds: number, stands = () => true) => {
    for (let picture = 0; picture < 200; picture += 1) {
      stage.draw({ view, isSeen: () => true, stands, seconds, written: 0 });
      if (!stage.isWaiting()) {
        return;
      }
    }
    assert.fail("some effects never get ready");
  };
  return { stage, draw };
}

test("the effects in view play, and those that are only a dot do not", () => {
  const near = play(mapOf({ Fire: effectOf(100) }, placed("Fire", [0, 0, 0])));
  assert.equal(near.stage.isLively(), false);
  near.draw(0);
  assert.equal(near.stage.isLively(), true);
  near.draw(1, () => false);
  assert.equal(near.stage.isLively(), false, "it is not in this layer");

  const dot = play(mapOf({ Fire: effectOf(2) }, placed("Fire", [0, 0, 0])));
  dot.draw(0);
  dot.draw(1);
  assert.equal(dot.stage.isLively(), false);
});

test("a slow computer plays half of them, until too few are left to help", () => {
  const fires = Array.from({ length: 40 }, (_, i) => placed("Fire", [i, 0, 0]));
  const items = Object.fromEntries(fires.map((fire, i) => [`{${i}}`, fire]));
  const bin: BinJson = { Fire: effectOf(100), Chunk: { items } };
  const { stage, draw } = play(bin);
  draw(0);
  assert.equal(stage.ease(), true);
  draw(0.1);
  assert.equal(stage.ease(), false);
});

test("only so many downloads are on their way at once", async () => {
  const asked: string[] = [];
  const finish: (() => void)[] = [];
  const downloads = {
    ...NO_FILES,
    bytes(url: string) {
      asked.push(url);
      return new Promise<ArrayBuffer>((resolve, reject) => {
        finish.push(() => (url === "b" ? reject(new Error("gone")) : resolve(new ArrayBuffer(1))));
      });
    },
  };
  const line = inLine(downloads, 2);
  const all = ["a", "b", "c", "d"].map((url) => line.bytes(url).catch(() => undefined));
  const settle = () => new Promise((resolve) => setTimeout(resolve));
  assert.deepEqual(asked, ["a", "b"]);
  finish[1]();
  await settle();
  assert.deepEqual(asked, ["a", "b", "c"], "one that failed makes room too");
  finish[0]();
  finish[2]();
  await settle();
  finish[3]();
  assert.equal((await Promise.all(all)).filter(Boolean).length, 3);
});

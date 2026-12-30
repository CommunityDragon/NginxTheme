// How the figures on a map stay within what a machine can show (src/extensions/map/state/stills.ts, crowd.ts), and how
// a mesh gets fewer triangles (src/lib/character/shorter.ts).
import assert from "node:assert/strict";
import { type MockTimers, test } from "node:test";
import { fitIn } from "../../src/extensions/map/state/crowd.ts";
import type { Group } from "../../src/extensions/map/state/group.ts";
import type { Placement } from "../../src/extensions/map/state/placements.ts";
import { createStills } from "../../src/extensions/map/state/stills.ts";
import type { Finder } from "../../src/extensions/map/state/things.ts";
import { shorten } from "../../src/lib/character/shorter.ts";
import type { Mesh } from "../../src/lib/character/skn.ts";
import { compose } from "../../src/lib/scene/matrix.ts";
import { viewFrom } from "../../src/lib/scene/view.ts";
import { machineFor } from "../../src/lib/tiles/machines.ts";
import { entriesOf } from "../../src/workers/things/entries.ts";
import type { Still, StillRequest } from "../../src/workers/things/protocol.ts";

/** a round thing of `rings` times twice as many squares, whose lower half is a part of its own */
function ball(rings: number): Mesh {
  const around = rings * 2;
  const positions: number[] = [];
  const uvs: number[] = [];
  for (let ring = 0; ring <= rings; ring += 1) {
    for (let step = 0; step <= around; step += 1) {
      const [down, turn] = [(ring / rings) * Math.PI, (step / around) * Math.PI * 2];
      positions.push(
        Math.sin(down) * Math.cos(turn),
        Math.cos(down),
        Math.sin(down) * Math.sin(turn),
      );
      uvs.push(step / around, ring / rings);
    }
  }
  const indices: number[] = [];
  for (let ring = 0; ring < rings; ring += 1) {
    for (let step = 0; step < around; step += 1) {
      const corner = ring * (around + 1) + step;
      const below = corner + around + 1;
      indices.push(corner, corner + 1, below, below, corner + 1, below + 1);
    }
  }
  const half = indices.length / 2;
  const count = positions.length / 3;
  return {
    parts: [
      { name: "upper", firstIndex: 0, indexCount: half },
      { name: "lower", firstIndex: half, indexCount: half },
    ],
    indices: Uint32Array.from(indices),
    positions: Float32Array.from(positions),
    normals: Float32Array.from(positions),
    uvs: Float32Array.from(uvs),
    influences: new Uint16Array(count * 4),
    weights: Float32Array.from({ length: count * 4 }, (_, i) => (i % 4 === 0 ? 1 : 0)),
  };
}

/** the corners of a mesh that lie farther from the middle than a ball's do, or nearer */
const offBall = ({ positions }: Mesh) =>
  Array.from({ length: positions.length / 3 }, (_, i) =>
    Math.hypot(...positions.subarray(i * 3, i * 3 + 3)),
  ).filter((reach) => Math.abs(reach - 1) > 1e-5);

test("a shorter mesh has the same parts, its corners on the old ones and none too many", () => {
  const whole = ball(24);
  assert.equal(whole.indices.length / 3, 2304);

  const short = shorten(whole, 300);

  const count = short.indices.length / 3;
  assert.ok(count <= 300 && count > 80, `${count} triangles`);
  assert.deepEqual(
    short.parts.map(({ name }) => name),
    ["upper", "lower"],
  );
  assert.ok(short.parts.every(({ indexCount }) => indexCount > 0));
  assert.equal(
    short.parts.reduce((sum, { indexCount }) => sum + indexCount, 0),
    short.indices.length,
  );
  assert.ok(Math.max(...short.indices) < short.positions.length / 3);
  assert.deepEqual(offBall(short), []);
});

test("a mesh with few triangles stays as it is, without the corners that no part has", () => {
  const whole = ball(4);
  const [upper] = whole.parts;

  const kept = shorten({ ...whole, parts: [upper] }, 1000);

  assert.equal(kept.indices.length, upper.indexCount);
  assert.ok(kept.positions.length < whole.positions.length);
  assert.deepEqual(kept.parts, [upper]);
});

test("a picture has room for so many triangles: the largest come first, far ones with fewer", () => {
  const bodies = { near: { triangles: 1000 }, far: { triangles: 100 } };
  const seen = [0.5, 0.4, 0.3, 0.01].map((share) => ({ share }));

  const drawn = fitIn(seen, 2250, () => bodies);

  // the third finds room for its shorter list only, and the last is far away
  assert.deepEqual(
    drawn.map(({ body }) => body.triangles),
    [1000, 1000, 100, 100],
  );
  assert.equal(fitIn(seen, 1050, () => bodies).length, 1);
});

// ---- the list of what is on a map ----

/** a text in pieces of so many bytes, as it may arrive */
async function* inPieces(text: string, size: number) {
  const bytes = new TextEncoder().encode(text);
  for (let i = 0; i < bytes.length; i += size) {
    yield bytes.subarray(i, i + size);
  }
}

test("a list is read one entry at a time, however it arrives", async () => {
  const list = {
    'a, "b": {': { text: "] } , \\", list: [1, [2, { deep: null }]], __type: "Kept" },
    Größe: { __type: "Kept" },
    fire: { inner: { __type: "Kept" }, __type: "Fire" },
    plain: [1, 2],
    last: 5,
  };
  const { fire, ...wanted } = list;
  assert.equal(fire.__type, "Fire");

  for (const text of [JSON.stringify(list), JSON.stringify(list, undefined, 4)]) {
    for (const size of [1, 7, 4096]) {
      const read: Record<string, unknown> = {};
      for await (const [name, value] of entriesOf(
        inPieces(text, size),
        (type) => type !== "Fire",
      )) {
        read[name] = value;
      }
      assert.deepEqual(read, wanted);
    }
  }
});

test("an empty list has no entries", async () => {
  for await (const entry of entriesOf(inPieces("{ }", 8), () => true)) {
    assert.fail(String(entry));
  }
});

// ---- the figures of a weak machine ----

const { allowance } = machineFor({ isSoftware: true, isPhone: true });

const standing = (character: string, x: number): Placement => ({
  character,
  skin: 0,
  idle: "",
  world: compose({ translation: [x, 0, 0], rotation: [0, 0, 0, 1], scale: [1, 1, 1] }),
  layers: 255,
  rule: 0,
});

/** the camera over a spot on the ground */
const over = (x: number) =>
  viewFrom({ target: [-x, 0, 0], turn: 0, tilt: 0.6, distance: 2000, angle: 0.6, aspect: 1 });

const picture = (side: number) => ({ width: side, height: side }) as ImageBitmap;

const stillOf = (side: number): Still => {
  const mesh = ball(4);
  const wears = mesh.parts.map(() => ({ image: undefined, isSolid: true }));
  return {
    meshes: [mesh, mesh],
    solidCounts: [
      [0, 0],
      [0, 0],
    ],
    wears: [{ image: picture(side), isSolid: true }, wears[1]],
    scale: 1,
    reach: 200,
  };
};

/** the stills of a map with these figures, what was asked for, and who is on the stage */
function onMap(timers: MockTimers, placements: Placement[], side = 128) {
  timers.enable({ apis: ["setTimeout"] });
  const asked: StillRequest[] = [];
  const stage: Group[] = [];
  const finder = {
    async still(request: StillRequest) {
      asked.push(request);
      return stillOf(side);
    },
  } as unknown as Finder;
  const stills = createStills({ game: "/game/", placements, allowance }, finder, {
    add: (group) => stage.push(group),
    remove: (group) => stage.splice(stage.indexOf(group), 1),
  });
  const look = async (x: number, isResting = true) => {
    const near = (box: { low: number[]; high: number[] }) =>
      box.low[0] < x + 1500 && box.high[0] > x - 1500;
    const sight = { view: over(x), isSeen: near, stands: () => true };
    stills.look(sight);
    if (isResting) {
      // the same picture again, sharper
      stills.look(sight);
      timers.tick(1000);
      await new Promise(setImmediate);
    }
  };
  return { asked, stage, look };
}

test("a figure is fetched once somebody comes near it, one time for all its places", async ({
  mock,
}) => {
  const { asked, stage, look } = onMap(mock.timers, [
    standing("turret", 0),
    standing("turret", 300),
    standing("sru_baron", 9000),
  ]);

  await look(0);
  await look(0);
  assert.deepEqual(
    asked.map(({ character }) => character),
    ["turret"],
  );
  assert.deepEqual(
    stage.map(({ places }) => places.length),
    [2],
  );
  assert.equal(asked[0].side, allowance.side);

  await look(9000);
  assert.deepEqual(
    asked.map(({ character }) => character),
    ["turret", "sru_baron"],
  );
  assert.equal(stage.length, 2);
});

test("when the pictures take too much, the figures go that nobody sees", async ({ mock }) => {
  // one of these takes all there is
  const side = Math.sqrt(allowance.pictureBytes / 4);
  const { asked, stage, look } = onMap(
    mock.timers,
    [standing("turret", 0), standing("sru_baron", 9000)],
    side,
  );

  await look(0);
  await look(9000);

  assert.deepEqual(stage.length, 1);
  assert.deepEqual(stage[0].places[0].character, "sru_baron");
  await look(0);
  assert.equal(asked.length, 3);
});

test("while the camera moves no figure is fetched", async ({ mock }) => {
  const { asked, look } = onMap(mock.timers, [standing("turret", 0)]);

  // so slow is a machine that draws one picture a second
  for (const x of [200, 150, 100, 50]) {
    await look(x, false);
    mock.timers.tick(1000);
  }
  assert.equal(asked.length, 0);

  await look(50, false);
  mock.timers.tick(300);
  assert.equal(asked.length, 1);
});

test("a figure is fetched even when nothing is drawn any more", async ({ mock }) => {
  const { asked, look } = onMap(mock.timers, [standing("turret", 0)]);

  await look(0, false);
  mock.timers.tick(2000);
  assert.equal(asked.length, 1);
});

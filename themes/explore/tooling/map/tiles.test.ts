// How the page chooses what it draws of a map, and where that lies, with a small map that is written for these tests.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createChooser,
  type Listed,
  pagesFor,
} from "../../src/extensions/map/state/tiles/choice.ts";
import { createGovernor } from "../../src/extensions/map/state/tiles/governor.ts";
import { createHeap } from "../../src/extensions/map/state/tiles/heap.ts";
import { createHidden } from "../../src/extensions/map/state/tiles/hidden.ts";
import { FLOOR, machineFor } from "../../src/extensions/map/state/tiles/machines.ts";
import { createPlaces } from "../../src/extensions/map/state/tiles/places.ts";
import { createPlan } from "../../src/extensions/map/state/tiles/plan.ts";
import { createShelf } from "../../src/extensions/map/state/tiles/shelf.ts";
import { createSight } from "../../src/extensions/map/state/tiles/sight.ts";
import { stackBytes, stacksFor } from "../../src/extensions/map/state/tiles/stacks.ts";
import type { Shot } from "../../src/lib/scene/view.ts";
import {
  type PictureTable,
  type Piece,
  pictureWish,
  type Tail,
} from "../../src/workers/tiles/protocol.ts";
import { readTree } from "../../src/workers/tiles/tree-file.ts";
import { makeSmallMap } from "./tiles-file.ts";

const small = makeSmallMap();
const { tree } = readTree((small.files.get("tree.bin") ?? new Uint8Array()).buffer);
const TOPS = [0, 1];
const EVERYTHING = { triangles: 1_000_000, pages: 10_000, pixels: 0 };

const listOf = ({ items, count }: Listed) => [...items.subarray(0, count)];
const trianglesOf = (pieces: number[]) =>
  pieces.reduce((sum, piece) => sum + tree.triangles[piece], 0);

const shotFrom = (target: number[], turn = 0, tilt = 0): Shot => ({
  ...{ target, turn, tilt, distance: 0, angle: 1, aspect: 1 },
  ...{ near: 0.1, far: 2000 },
});

/** everything shows, and errors count as from a place */
function scopeFrom(eye: number[], isShown: (piece: number) => boolean = () => true) {
  const sight = createSight(tree.boxes);
  sight.aim({ shot: shotFrom(eye), height: 800, slack: 0 });
  return { isShown, distanceTo: sight.distanceTo, pixels: sight.pixels };
}

/** the same numbers each time, from 0 to 1 */
function dice(seed: number) {
  let state = seed;
  return () => {
    state = (state * 48271) % 2147483647;
    return state / 2147483647;
  };
}

/** the pieces at the bottom that a piece stands for */
function bottomOf(piece: number): number[] {
  const child = tree.children[piece];
  return child === 0 ? [piece] : [...bottomOf(child), ...bottomOf(child + 1)];
}

test("the heaviest comes first out of a heap", () => {
  const heap = createHeap(100);
  const roll = dice(5);
  const weights = Array.from({ length: 100 }, roll);
  weights.forEach((weight, item) => {
    heap.push(item, weight);
  });
  const popped = weights.map(() => weights[heap.pop()]);
  assert.deepEqual(
    popped,
    weights.toSorted((one, other) => other - one),
  );
  assert.equal(heap.count(), 0);
});

test("a map is chosen in full where there is room, and within the budget where there is not", () => {
  const chooser = createChooser(tree);
  const scope = scopeFrom([0, 2, 0]);
  chooser.choose(TOPS, scope, EVERYTHING);
  assert.deepEqual(listOf(chooser.wanted).toSorted(), TOPS.flatMap(bottomOf).toSorted());

  for (const triangles of [300, 1000, 2500]) {
    chooser.choose(TOPS, scope, { ...EVERYTHING, triangles });
    const wanted = listOf(chooser.wanted);
    assert.ok(trianglesOf(wanted) <= triangles);
    // one more replacement would have been too much
    assert.ok(trianglesOf(wanted) > triangles - 256);
    assert.equal(trianglesOf(wanted), chooser.triangles());
    assert.deepEqual(wanted.flatMap(bottomOf).toSorted(), TOPS.flatMap(bottomOf).toSorted());
  }
});

test("what is near is finer than what is far", () => {
  const chooser = createChooser(tree);
  chooser.choose(TOPS, scopeFrom([-30, 2, -30]), { ...EVERYTHING, triangles: 1500 });
  const wanted = listOf(chooser.wanted);
  const depthAt = (x: number, z: number) => {
    const found = wanted.find((piece) => {
      const { low, high } = small.pieces[piece];
      return low[0] <= x && x < high[0] && low[1] <= z && z < high[1];
    });
    return small.pieces[found ?? 0].depth;
  };
  assert.ok(depthAt(-30, -30) > depthAt(30, 30));
});

test("pieces stay whole where their error does not show", () => {
  const chooser = createChooser(tree);
  chooser.choose(TOPS, scopeFrom([0, 2, 0]), { ...EVERYTHING, pixels: 1e9 });
  assert.deepEqual(listOf(chooser.wanted).toSorted(), TOPS);
});

test("a choice stays within the pages of the memory, with all that is above it", () => {
  const chooser = createChooser(tree);
  chooser.choose(TOPS, scopeFrom([0, 2, 0]), { ...EVERYTHING, pages: 20 });
  const all = [...listOf(chooser.wanted), ...listOf(chooser.open)];
  const pages = all.map((piece) => pagesFor(tree.vertices[piece], tree.triangles[piece]));
  assert.ok(pages.reduce((sum, count) => sum + count, 0) <= 20);
});

test("while things arrive in any order there is never a hole, and nothing is drawn twice", () => {
  const chooser = createChooser(tree);
  const roll = dice(77);
  for (let round = 0; round < 300; round += 1) {
    // a third of the map may be out of sight, and any of the pieces that are not at the top may be missing
    const hidden = new Set(
      tree.children.length > 0 && round % 3 === 0 ? bottomOf(2).slice(0, 5) : [],
    );
    const isShown = (piece: number) => bottomOf(piece).some((one) => !hidden.has(one));
    const eye = [roll() * 60 - 30, 2, roll() * 60 - 30];
    const triangles = 300 + roll() * 6000;
    chooser.choose(TOPS, scopeFrom(eye, isShown), { ...EVERYTHING, triangles });

    const share = roll();
    const there = new Set(
      small.pieces.flatMap((_, piece) => (piece < tree.first || roll() < share ? [piece] : [])),
    );
    const drawn = listOf(chooser.standIn(TOPS, (piece) => there.has(piece)));
    assert.ok(drawn.every((piece) => there.has(piece)));
    const covered = drawn.flatMap(bottomOf);
    assert.equal(new Set(covered).size, covered.length, "something is drawn twice");
    const missing = TOPS.flatMap(bottomOf).filter((one) => !covered.includes(one));
    assert.ok(
      missing.every((one) => hidden.has(one)),
      "there is a hole",
    );
  }
});

test("a piece in view is seen, one behind the camera is not, and one may turn a little", () => {
  const sight = createSight(Float32Array.of(-1, 1, -20, 1, 3, -10, -1, 1, 10, 1, 3, 20));
  const shot = shotFrom([0, 2, 0]);
  sight.aim({ shot, height: 800, slack: 0.5 });
  assert.deepEqual([0, 1].map(sight.isSeen), [true, false]);
  assert.equal(sight.distanceTo(0), 10);
  const metre = 400 / Math.tan(0.5);
  assert.ok(
    Math.abs(sight.pixelsAt(Float32Array.of(-1, 1, -20, 1, 3, -10), 0) - metre / 10) < 1e-6,
  );
  assert.equal(sight.pixelsAt(Float32Array.of(-1, 1, 10, 1, 3, 20), 0), 0);
  assert.ok(sight.covers(shot));
  assert.ok(sight.covers(shotFrom([0.4, 2, 0], 0.02)));
  assert.ok(!sight.covers(shotFrom([0.6, 2, 0])));
  assert.ok(!sight.covers(shotFrom([0, 2, 0], 0.5)));
});

test("what no group shows is hidden, with all below it, and what is above while one of them shows", () => {
  const hidden = createHidden(tree);
  const words = Math.ceil(tree.groups.length / 32);
  const views = {
    ...{ low: [-32, 0, -32], cell: 2, grid: [32, 4, 32] },
    cells: Uint16Array.from({ length: 32 * 4 * 32 }, (_, cell) => (cell === 0 ? 1 : 0)),
    sets: Uint32Array.from({ length: words * 2 }, (_, word) => (word < words ? 0xffffffff : 0)),
  };
  const [first, second] = [...tree.groups.keys()].filter(
    (group) => tree.children[tree.groups[group]] > 0,
  );
  views.sets[words] = 1 << first;
  assert.equal(hidden.stand([-31, 1, -31]), false);
  hidden.setViews(views);
  assert.equal(hidden.stand([-31, 1, -31]), true);

  const [seen, other] = [tree.groups[first], tree.groups[second]];
  assert.ok(!hidden.isHidden(seen));
  assert.ok(!hidden.isHidden(tree.children[seen]));
  assert.ok(!hidden.isHidden(0));
  assert.ok(hidden.isHidden(other));
  assert.ok(hidden.isHidden(tree.children[other] + 1));
  for (let piece = 0; piece < tree.children.length; piece += 1) {
    const shows = bottomOf(piece).some((one) => bottomOf(seen).includes(one));
    assert.equal(hidden.isHidden(piece), !shows, `piece ${piece}`);
  }

  // nobody walks any more
  assert.equal(hidden.stand(undefined), true);
  assert.ok(!hidden.isHidden(other));
});

/** a piece with so many vertices and triangles, whose corners count on */
function madePiece(piece: number, vertices: number, triangles: number, runs: number[]): Piece {
  return {
    piece,
    vertices: new Uint8Array(vertices * 16),
    indices: Uint16Array.from({ length: triangles * 3 }, (_, i) => i % vertices),
    frame: new Float32Array(8),
    runs: Uint32Array.from(runs),
    spans: new Float32Array(runs.length / 4),
    boxes: new Float32Array((runs.length / 4) * 6),
  };
}

test("the pieces that matter least make room, those that are needed and those at the top stay", () => {
  const weights = [0, 5, 1, 3, 9];
  const shelf = createShelf(10, { pages: 8, first: 1, weightOf: (piece) => weights[piece] });
  const add = (piece: number) => shelf.add(madePiece(piece, 300, 100, []));
  assert.deepEqual(
    [0, 1, 2, 3].map(add).map((kept) => kept?.pages.length),
    [2, 2, 2, 2],
  );
  shelf.begin();
  shelf.need(2);
  assert.ok(add(4));
  assert.deepEqual([0, 1, 2, 3, 4].map(shelf.isThere), [true, true, true, false, true]);

  // 1 is the only one that may still go: the others are needed in this round, and 0 stays for good
  assert.ok(add(3));
  assert.ok(!shelf.isThere(1));
  assert.equal(add(1), undefined);
  assert.ok(shelf.isThere(0));
});

test("the triangles of a texture and look become one list, the nearest first", () => {
  const shelf = createShelf(3, { pages: 12, first: 0, weightOf: () => 0 });
  // pieces of 300 triangles: solid ones with picture 0, solid ones with picture 1, and some glass
  const runs = [0, 0, 0, 300, 1, 0, 300, 300, 1, 2, 600, 300];
  const kept = [0, 1].map((piece) => shelf.add(madePiece(piece, 600, 300, runs)));
  const plan = createPlan(shelf, 700, 2);
  const drawn = { items: Uint32Array.of(1, 0), count: 2 };
  plan.make(drawn, Uint8Array.of(0, 1));
  assert.equal(plan.total(), 1800);
  assert.deepEqual([plan.countOf(0, 0), plan.countOf(0, 1), plan.countOf(2, 1)], [600, 600, 600]);
  assert.equal(plan.countOf(2, 0), 0);

  const [far, near] = kept.map((one) => one?.pages ?? []);
  const vertexAt = (look: number, texture: number, i: number) =>
    plan.indices[plan.startOf(look, texture) + i];
  assert.equal(vertexAt(0, 0, 0), near[0] * 256);
  assert.equal(vertexAt(0, 0, 299), near[1] * 256 + 43);
  assert.equal(vertexAt(0, 0, 300), far[0] * 256);
  // glass is drawn from the farthest to the nearest
  assert.equal(vertexAt(2, 1, 0), far[0] * 256);
  assert.equal(vertexAt(2, 1, 300), near[0] * 256);

  // pictures that lie in the same texture are drawn together
  plan.make(drawn, Uint8Array.of(1, 1));
  assert.deepEqual([plan.countOf(0, 0), plan.countOf(0, 1)], [0, 1200]);
});

test("a list that is too long leaves out what is farthest", () => {
  const shelf = createShelf(3, { pages: 12, first: 0, weightOf: () => 0 });
  for (const piece of [0, 1, 2]) {
    shelf.add(madePiece(piece, 300, 300, [0, 0, 0, 900]));
  }
  const plan = createPlan(shelf, 700, 1);
  plan.make({ items: Uint32Array.of(0, 1, 2), count: 3 }, Uint8Array.of(0));
  assert.equal(plan.total(), 1800);
});

const PICTURES: PictureTable = {
  sides: Uint16Array.of(1024, 256, 64, 32, 512),
  hasAlpha: Uint8Array.of(0, 0, 0, 0, 1),
  cuts: new Uint8Array(5),
};

const SHARES = { 64: 0.1, 128: 0.2, 256: 0.3, 512: 0.2, 1024: 0.2 };

test("the memory for pictures is shared out, and never more than there is", () => {
  const bytes = 3 << 20;
  for (const isUnpacked of [false, true]) {
    const stacks = stacksFor(PICTURES, { bytes, shares: SHARES, isUnpacked, layers: 256 });
    const used = stacks.map((one) => one.count * stackBytes(one.side, one.hasAlpha, isUnpacked));
    assert.ok(used.reduce((sum, size) => sum + size, 0) <= bytes);
    assert.ok(stacks.length > 1);
  }
  const room = { bytes: 1 << 30, isUnpacked: false, layers: 256 };
  const many = stacksFor(PICTURES, { ...room, shares: SHARES });
  // one place for every picture that is as large, and none that nobody could use
  const solid = many.filter(({ hasAlpha }) => !hasAlpha).map(({ side, count }) => [side, count]);
  assert.deepEqual(solid, [
    [1024, 1],
    [512, 1],
    [256, 2],
    [128, 2],
    [64, 3],
  ]);
  const small = stacksFor(PICTURES, { ...room, shares: { 64: 0.5, 128: 0.5 } });
  assert.ok(small.every(({ side }) => side <= 128));
});

test("a picture gets the size it shows, and whoever needs it least makes room", () => {
  const stacks = [
    { side: 256, hasAlpha: false, count: 1 },
    { side: 64, hasAlpha: false, count: 1 },
  ];
  const tails: Tail[] = [
    { hasAlpha: false, pictures: [0, 1, 2, 3, 5], levels: [] },
    { hasAlpha: true, pictures: [4], levels: [] },
  ];
  const places = createPlaces(PICTURES, stacks, tails);
  assert.deepEqual([...places.textures], [2, 2, 2, 2, 3, 2]);
  assert.equal(places.layers[5], 4);

  const wishes = createHeap(20);
  const wishFor = (reaches: number[][], isMoving = false) => {
    places.begin();
    for (const [picture, reach] of reaches) {
      places.ask(picture, reach);
    }
    wishes.clear();
    places.wishInto(wishes, isMoving);
    return Array.from({ length: wishes.count() }, () => wishes.pop());
  };
  // the one that shows largest gets the large place, the next one the small one, and small things none
  const wanted = wishFor([
    [0, 900],
    [1, 200],
    [2, 20],
  ]);
  assert.deepEqual(wanted, [pictureWish(0, 2), pictureWish(1, 0)]);
  assert.deepEqual(places.settle(0, 256), { texture: 0, layer: 0 });
  assert.equal(places.settle(1, 256), undefined);
  assert.deepEqual(places.settle(1, 64), { texture: 1, layer: 0 });

  // now the other one is near, and the first one is gone
  assert.deepEqual(wishFor([[1, 900]]), [pictureWish(1, 2)]);
  assert.deepEqual(places.settle(1, 256), { texture: 0, layer: 0 });
  assert.equal(places.textures[0], 2);
  // while something moves, what one has just seen stays when it counts more
  assert.deepEqual(wishFor([[0, 300]], true), [pictureWish(0, 0)]);
  // its small place is free again
  assert.deepEqual(
    wishFor([
      [2, 70],
      [1, 900],
    ]),
    [pictureWish(2, 0)],
  );
});

const LIMITS = {
  least: { triangles: 20_000, density: 0.5 },
  most: { triangles: 1_000_000, density: 2 },
};

/** lets it watch pictures for a while on a machine that needs so many ms for 100,000 triangles */
function run(governor: ReturnType<typeof createGovernor>, pace: number, ms: number, from = 0) {
  let now = from;
  const seen: number[] = [];
  while (now < from + ms) {
    const { triangles } = governor.effort();
    const took = Math.max(1000 / 60, 4 + (triangles / 100_000) * pace);
    now += took;
    governor.watch(took, now);
    seen.push(took);
  }
  return { now, seen };
}

test("a slow machine gets less within half a second, down to the least", () => {
  const governor = createGovernor(LIMITS, 0.6);
  const { seen } = run(governor, 40, 500);
  assert.ok(seen[0] > 80);
  assert.ok((seen.at(-1) ?? 99) < 34, `${seen.at(-1)} ms`);
  run(governor, 1000, 3000);
  assert.deepEqual(governor.effort(), LIMITS.least);
});

test("a quick machine gets more, up to the most", () => {
  const governor = createGovernor(LIMITS, 0);
  run(governor, 0.5, 10_000);
  assert.deepEqual(governor.effort(), LIMITS.most);
});

test("once it has found what a machine can do it stays there", () => {
  const governor = createGovernor(LIMITS, 0.5);
  const { now } = run(governor, 12, 10_000);
  const { seen } = run(governor, 12, 20_000, now);
  const slow = seen.filter((took) => took > 32).length;
  assert.ok(slow < seen.length * 0.05, `${slow} of ${seen.length}`);
  assert.ok(governor.effort().triangles > 60_000);
});

test("a pause is no slow picture", () => {
  const governor = createGovernor(LIMITS, 0.5);
  const before = governor.effort();
  governor.watch(5000, 5000);
  governor.watch(16, 5016);
  governor.watch(5000, 10_016);
  assert.deepEqual(governor.effort(), before);
});

test("a machine that takes seconds for each picture gets the least at once", () => {
  const governor = createGovernor(LIMITS, 0.5);
  governor.watch(3000, 3000);
  governor.watch(3000, 6000);
  assert.deepEqual(governor.effort(), LIMITS.least);
});

test("the memory of every machine has room for what it draws", () => {
  const machines = [
    FLOOR,
    machineFor({ isSoftware: true, isPhone: true }),
    machineFor({ isSoftware: false, isPhone: true }),
    machineFor({ isSoftware: false, isPhone: false }),
  ];
  for (const { pages, limits, atRest, start } of machines) {
    // each piece has twice as many pages as its triangles need at most, and as much again lies above them
    assert.ok(pages * 256 >= atRest * 2);
    assert.ok(limits.most.triangles >= limits.least.triangles);
    assert.ok(start >= 0 && start <= 1);
  }
});

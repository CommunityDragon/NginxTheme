// How a screen is drawn: where its parts stand on a wide monitor, what shows, and the pieces of a frame.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Part, Scene, ScreenFile } from "../../src/extensions/interface/state/files.ts";
import "../list-library.ts";

const { boxOf, overlapOf, planOf } = await import("../../src/extensions/interface/state/plan.ts");
const { isBlank, isSceneOn, openedIn, shownIn, stateUnder, UNTOUCHED } = await import(
  "../../src/extensions/interface/state/opening.ts"
);
const { broken, cellsOf, firstOf, onCanvas } = await import(
  "../../src/extensions/interface/state/painter.ts"
);
const { cameraFor, kept, zoomed } = await import(
  "../../src/extensions/interface/state/pan-zoom.ts"
);
const { plainText } = await import("../../src/extensions/interface/state/words.ts");

const part = (id: string, more: Partial<Part> = {}): Part => ({
  id,
  kind: "icon",
  layer: 1,
  rect: [0, 0, 100, 100],
  picture: `assets/${id}`,
  ...more,
});
const scene = (id: string, elements: Part[], more: Partial<Scene> = {}): Scene => ({
  id,
  layer: 1,
  elements,
  ...more,
});
const fileOf = (...scenes: Scene[]): ScreenFile => ({ size: [1600, 1200], scenes });

const idsOf = (file: ScreenFile, looking = {}) => {
  const plan = planOf(file);
  return shownIn(plan, openedIn(plan), { ...UNTOUCHED, ...looking }).map(
    (placed) => placed.part.id,
  );
};

test("on a wide monitor a part keeps to its edge", () => {
  const plan = planOf(
    fileOf(
      scene("frame", [
        part("left", { anchor: [0, 0] }),
        part("middle", { anchor: [0.5, 1] }),
        part("right", { anchor: [1, 1] }),
        part("across", { anchor: [0, 0, 1, 0] }),
        part("none", { rect: undefined }),
      ]),
    ),
  );
  assert.deepEqual([plan.width, plan.height], [2133, 1200]);
  const xOf = (id: string) => plan.byId.get(id)?.box?.x;
  assert.deepEqual([xOf("left"), xOf("middle"), xOf("right")], [0, 266.5, 533]);
  assert.equal(plan.byId.get("across")?.box?.w, 633);
  assert.equal(plan.byId.get("none")?.box, undefined);
});

test("a part of a smaller screen is made larger, and a screen without a size gets the usual one", () => {
  const small = planOf(fileOf(scene("one", [part("a", { size: [800, 600] })])));
  assert.deepEqual(small.byId.get("a")?.box, { x: 0, y: 0, w: 200, h: 200 });
  const none = planOf({ size: [1, 1], scenes: [scene("bars", [part("a")])] });
  assert.deepEqual([none.width, none.height], [2133, 1200]);
});

test("a button and a group stand where their parts do", () => {
  const plan = planOf(
    fileOf(
      scene("one", [
        part("a"),
        part("b", { rect: [300, 0, 100, 50] }),
        part("group", { rect: undefined, parts: ["a", "b"] }),
        part("button", { rect: undefined, hit: "b", states: { default: ["a"], hover: ["b"] } }),
      ]),
    ),
  );
  assert.deepEqual(plan.byId.get("group")?.box, { x: 0, y: 0, w: 400, h: 100 });
  assert.deepEqual(plan.byId.get("button")?.box, { x: 300, y: 0, w: 100, h: 50 });
  assert.equal(plan.byId.get("a")?.button?.id, "button");
});

test("what is hidden stays hidden, until everything shows", () => {
  const file = fileOf(
    scene("frame", [part("a"), part("b", { hidden: true }), part("empty", { picture: undefined })]),
    scene("tip", [part("c")], { hidden: true }),
  );
  assert.deepEqual(idsOf(file), ["a"]);
  assert.deepEqual(idsOf(file, { isAll: true }), ["a", "b", "c"]);
  assert.deepEqual(idsOf(file, { parts: new Map([["a", false]]) }), []);
  assert.deepEqual(idsOf(file, { scenes: new Map([["tip", true]]) }), ["a", "c"]);
});

test("a screen that opens on a key is open, with its scenes that have room beside each other", () => {
  const file = fileOf(
    scene("shop", [part("back", { rect: [0, 0, 900, 900] })], { hidden: true }),
    scene("list", [part("l1"), part("l2")], { hidden: true, parent: "shop" }),
    scene("other", [part("o1")], { hidden: true, parent: "shop" }),
    scene("details", [part("d1", { rect: [500, 0, 100, 100] })], { hidden: true, parent: "shop" }),
    scene("news", [part("n1")], { hidden: true }),
  );
  const plan = planOf(file);
  const opened = openedIn(plan);
  assert.deepEqual([...opened].sort(), ["details", "list", "shop"]);
  assert.deepEqual(idsOf(file), ["back", "l1", "l2", "d1"]);

  // one that was opened by hand closes with what it opens with
  const [shop, list] = plan.scenes;
  const closed = { ...UNTOUCHED, scenes: new Map([["shop", false]]) };
  assert.ok(isSceneOn(plan, list, opened, UNTOUCHED));
  assert.ok(!isSceneOn(plan, list, opened, closed));
  assert.ok(!isSceneOn(plan, shop, opened, closed));
});

test("a button shows the parts of its state, and many have none for the pointer", () => {
  const states = { default: ["plain"], hover: ["lit"], selected: ["on"], selectedhover: ["onlit"] };
  const button = part("button", { kind: "button", picture: undefined, states });
  const looks = ["plain", "lit", "on", "onlit"].map((id) =>
    part(id, { hidden: id !== "plain" || undefined }),
  );
  const file = fileOf(scene("one", [button, ...looks]));
  assert.deepEqual(idsOf(file), ["plain"]);
  assert.deepEqual(idsOf(file, { states: new Map([["button", "hover"]]) }), ["lit"]);
  assert.equal(stateUnder(button, "hover"), "hover");
  assert.equal(stateUnder(button, "clicked"), "default");
  assert.equal(stateUnder({ ...button, state: "selected" }, "hover"), "selectedhover");
});

test("a scene that is cut off shows only inside of its place", () => {
  const plan = planOf(
    fileOf(
      scene("list", [part("window", { picture: undefined, clip: "rows" })]),
      scene("rows", [part("row", { rect: [0, 50, 100, 200] })], { parent: "list" }),
    ),
  );
  assert.deepEqual(plan.byId.get("row")?.clip, { x: 0, y: 0, w: 100, h: 100 });
  assert.equal(plan.byId.get("window")?.clip, undefined);
});

test("boxes", () => {
  const one = { x: 0, y: 0, w: 10, h: 10 };
  const other = { x: 5, y: 5, w: 10, h: 10 };
  assert.deepEqual(boxOf([one, other]), { x: 0, y: 0, w: 15, h: 15 });
  assert.equal(boxOf([]), undefined);
  assert.deepEqual(overlapOf(one, other), { x: 5, y: 5, w: 5, h: 5 });
  assert.equal(overlapOf(one, { ...other, x: 10 }), undefined);
});

test("two parts that touch have no line between them on the canvas", () => {
  const camera = { x: 0.3, y: 0, scale: 0.37 };
  const left = onCanvas({ x: 0, y: 0, w: 33, h: 10 }, camera);
  const right = onCanvas({ x: 33, y: 0, w: 33, h: 10 }, camera);
  assert.equal(left.x + left.w, right.x);
  assert.equal(onCanvas({ x: 0, y: 0, w: 0.1, h: 0.1 }, camera).w, 1);
});

test("the edges of a frame keep their size, and share a place that is too small for them", () => {
  const slices = { cut: [10, 10, 10, 10], draw: [5, 5, 5, 5] } as const;
  const first = { width: 40, height: 40, shrunk: [1, 1] as [number, number] };
  const own = { cut: [...slices.cut], draw: [...slices.draw] } as Parameters<typeof cellsOf>[0];
  const cells = cellsOf(own, first, { w: 100, h: 20, scale: 2 });
  // two edges of ten fill its height: there is nothing left for the middle row
  assert.equal(cells.length, 6);
  assert.deepEqual(cells[0], {
    from: { x: 0, y: 0, w: 10, h: 10 },
    to: { x: 0, y: 0, w: 10, h: 10 },
  });
  assert.deepEqual(cells[1].to, { x: 10, y: 0, w: 80, h: 10 });

  const tight = cellsOf(own, first, { w: 10, h: 10, scale: 2 });
  assert.deepEqual(tight.at(-1)?.to, { x: 5, y: 5, w: 5, h: 5 });
});

test("a film strip is drawn with its first picture, in whatever size it came", () => {
  const strip = {
    id: "strip",
    name: "Strip",
    sheet: "",
    screens: [],
    width: 400,
    height: 200,
    frames: { count: 7, columns: 4, fps: 10 },
  };
  assert.deepEqual(firstOf(strip, { width: 200, height: 50 }), {
    width: 50,
    height: 25,
    shrunk: [0.5, 0.25],
  });
});

test("words lose the marks that the game reads in them, and values stay empty", () => {
  assert.equal(plainText("<font color='#fff'>Round</font> @Round@"), "Round");
  assert.equal(plainText("One<br>two<BR/>three"), "One\ntwo\nthree");
  assert.equal(plainText("%i:goldCoins% 3 < 5"), "3 < 5");
  const measure = (line: string) => line.length;
  assert.deepEqual(broken("one two three", 7, measure), ["one two", "three"]);
  assert.deepEqual(broken("endless", 3, measure), ["endless"]);
});

test("the camera fits what shows, zooms around a point and never loses the screen", () => {
  const size = { width: 200, height: 100 };
  const box = { x: 100, y: 100, w: 400, h: 100 };
  const camera = cameraFor(box, size);
  assert.equal(camera.scale, 0.46);
  assert.equal((box.x + box.w / 2) * camera.scale + camera.x, 100);

  const at = { x: 50, y: 25 };
  const nearer = zoomed(camera, 2, at, [0.1, 10]);
  assert.equal((at.x - nearer.x) / nearer.scale, (at.x - camera.x) / camera.scale);
  assert.equal(zoomed(camera, 100, at, [0.1, 10]).scale, 10);

  const far = kept({ ...camera, x: 9999 }, box, size);
  assert.equal(box.x * far.scale + far.x, 100);
});

test("a screen of which nothing shows until the game needs it is known", () => {
  const isBlankIn = (file: ScreenFile) => {
    const plan = planOf(file);
    return isBlank(plan, openedIn(plan));
  };
  assert.ok(isBlankIn(fileOf(scene("banner", [part("dragon", { hidden: true })]))));
  assert.ok(!isBlankIn(fileOf(scene("shop", [part("gold")], { hidden: true }))));
});

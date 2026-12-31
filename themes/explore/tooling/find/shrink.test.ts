// What is sent of a given picture: its size, its turning, its clear parts, and a frame that is partly outside.
import assert from "node:assert/strict";
import { test } from "node:test";
import { WHOLE } from "../../src/extensions/find/state/frame.ts";
import { isUpright, keptSize } from "../../src/extensions/find/state/open-picture.ts";
import {
  isClear,
  LONGEST,
  partIn,
  type Sheet,
  smallFile,
  smallSize,
} from "../../src/extensions/find/state/shrink.ts";

test("the longest side is 512, and nothing is made larger", () => {
  assert.deepEqual(smallSize({ width: 4000, height: 3000 }), { width: 512, height: 384 });
  assert.deepEqual(smallSize({ width: 100, height: 5000 }), { width: 10, height: 512 });
  assert.deepEqual(smallSize({ width: 64, height: 48 }), { width: 64, height: 48 });
  assert.deepEqual(smallSize({ width: 9000, height: 1 }), { width: 512, height: 1 });
});

test("the part in the frame", () => {
  const picture = { width: 200, height: 100 };
  assert.deepEqual(partIn(picture, WHOLE), { x: 0, y: 0, width: 200, height: 100 });
  assert.deepEqual(partIn(picture, { x: 0.5, y: 0.1, width: 0.25, height: 0.5 }), {
    x: 100,
    y: 10,
    width: 50,
    height: 50,
  });
});

test("a frame partly outside is cut, one wholly outside is still a point of the picture", () => {
  const picture = { width: 200, height: 100 };
  assert.deepEqual(partIn(picture, { x: -0.5, y: 0.5, width: 1, height: 3 }), {
    x: 0,
    y: 50,
    width: 100,
    height: 50,
  });
  for (const x of [-9, 9]) {
    const part = partIn(picture, { x, y: x, width: 1, height: 1 });
    assert.ok(part.width >= 1 && part.height >= 1);
    assert.ok(part.x >= 0 && part.x + part.width <= 200 && part.y + part.height <= 100);
  }
});

test("a very large picture is kept smaller, in its form", () => {
  assert.deepEqual(keptSize({ width: 1920, height: 1080 }), { width: 1920, height: 1080 });
  const photo = keptSize({ width: 9248, height: 6936 });
  assert.ok(photo.width * photo.height <= 9_010_000 && photo.width <= 4096);
  assert.ok(Math.abs(photo.width / photo.height - 4 / 3) < 0.01);
  assert.deepEqual(keptSize({ width: 40_960, height: 100 }), { width: 4096, height: 10 });
});

test("a photo that a browser forgot to turn is noticed", () => {
  const upright = { width: 3000, height: 4000 };
  assert.equal(isUpright(upright, { width: 750, height: 1000 }), true);
  assert.equal(isUpright(upright, { width: 1000, height: 750 }), false);
  // rounding is no turning
  assert.equal(isUpright({ width: 4096, height: 10 }, { width: 409, height: 1 }), true);
});

test("clear parts are found", () => {
  assert.equal(isClear([1, 2, 3, 255, 4, 5, 6, 255]), false);
  assert.equal(isClear([1, 2, 3, 255, 4, 5, 6, 254]), true);
});

/** a canvas that writes files of a size for each kind; Safari's writes no WebP */
function sheets({ isSeeThrough = false, sizes = {} as Record<string, number>, hasWebp = true }) {
  const made: Sheet[] = [];
  const create = () => {
    const sheet = {
      width: 0,
      height: 0,
      getContext: () => ({
        drawImage: () => undefined,
        getImageData: () => ({ data: [0, 0, 0, isSeeThrough ? 0 : 255] }),
      }),
      toBlob: (done: (file: Blob) => void, asked: string) => {
        const type = asked === "image/webp" && !hasWebp ? "image/png" : asked;
        done(new Blob([new Uint8Array(sizes[type] ?? 1000)], { type }));
      },
    } as unknown as Sheet;
    made.push(sheet);
    return sheet;
  };
  return { create, made };
}
const PICTURE = { width: 1000, height: 500 } as Sheet;

test("see-through stays: a small PNG, else a WebP, else a smaller PNG", async () => {
  const small = sheets({ isSeeThrough: true });
  assert.equal((await smallFile(PICTURE, WHOLE, small.create)).type, "image/png");
  assert.deepEqual([small.made[0].width, small.made[0].height], [LONGEST, LONGEST / 2]);

  const sizes = { "image/png": 300_000 };
  const large = sheets({ isSeeThrough: true, sizes });
  assert.equal((await smallFile(PICTURE, WHOLE, large.create)).type, "image/webp");

  const safari = sheets({ isSeeThrough: true, sizes, hasWebp: false });
  assert.equal((await smallFile(PICTURE, WHOLE, safari.create)).type, "image/png");
  assert.equal(safari.made.at(-1)?.width, LONGEST / 2);
});

test("a picture without clear parts is a WebP, or a JPEG in Safari", async () => {
  assert.equal((await smallFile(PICTURE, WHOLE, sheets({}).create)).type, "image/webp");
  const safari = sheets({ hasWebp: false });
  assert.equal((await smallFile(PICTURE, WHOLE, safari.create)).type, "image/jpeg");
});

// What a page needs is read once, although the page asks for it whenever something else arrives.
import assert from "node:assert/strict";
import { test } from "node:test";
import { oncePerName } from "../../src/extensions/cdn/state/once.ts";

test("a name is read once, also when it is asked for again after it is there", async () => {
  const read: string[] = [];
  const want = oncePerName(async (name) => {
    read.push(name);
  });

  await Promise.all([want("champion"), want("item"), want("champion")]);
  await want("champion");

  assert.deepEqual(read, ["champion", "item"]);
});

test("one that failed is read again", async () => {
  let isDown = true;
  const want = oncePerName(async () => {
    if (isDown) {
      throw new Error("no connection");
    }
  });

  await assert.rejects(want("champion"));
  isDown = false;

  await assert.doesNotReject(want("champion"));
});

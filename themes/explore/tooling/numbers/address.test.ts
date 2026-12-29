// The page's address, and when the patches came out (src/extensions/numbers/state/address.ts,
// src/lib/versions.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addressOf,
  picksFrom,
  picksInAddress,
} from "../../src/extensions/numbers/state/address.ts";
import { releaseTimes } from "../../src/lib/versions.ts";

const picksOf = (search: string) => {
  Object.assign(globalThis, { location: { search } });
  return picksInAddress();
};

test("the address says what a history shows, and nothing it does not have to", () => {
  for (const address of [
    "?view=numbers&champion=ahri",
    "?view=numbers&champion=ahri&show=history",
    "?view=numbers&champion=ahri&since=15.1&show=history&of=q&number=q.text2&rank=3",
    "?view=numbers&item=3078&show=history&number=thing.price",
    "?view=numbers&show=items",
  ]) {
    assert.equal(addressOf(picksOf(address)), address);
  }
});

test("what an address cannot mean is left out", () => {
  const { page, part, rank } = picksOf("?view=numbers&item=3078&show=history&of=q&rank=-2");
  assert.deepEqual([page, part, rank], ["history", "", 0]);
  assert.equal(picksOf("?view=numbers&show=history").page, "");
  assert.equal(picksOf("?view=numbers&champion=ahri&show=history&of=nothing").part, "");
});

test("the next champion shows its history too, with all of it", () => {
  const ahri = picksOf("?view=numbers&champion=ahri&since=15.1&show=history&of=q&number=q.cost");
  assert.equal(
    addressOf(picksFrom(ahri, { key: "ashe" })),
    "?view=numbers&champion=ashe&since=15.1&show=history",
  );
  assert.equal(
    addressOf(picksFrom(ahri, { kind: "items" })),
    "?view=numbers&show=items&since=15.1",
  );
  assert.equal(picksFrom(ahri, { kind: "items", key: "3078" }).page, "");
});

test("a folder that was written again does not say when its patch came out", () => {
  const folders = [
    { name: "pbe", mtime: "Mon, 28 Dec 2026 01:00:00 GMT" },
    { name: "13.4", mtime: "Wed, 22 Feb 2023 10:00:00 GMT" },
    { name: "13.3", mtime: "Tue, 29 Dec 2026 10:00:00 GMT" },
    { name: "13.1", mtime: "Wed, 11 Jan 2023 10:00:00 GMT" },
  ];
  assert.deepEqual([...releaseTimes(folders).keys()], ["13.4", "13.1"]);
});

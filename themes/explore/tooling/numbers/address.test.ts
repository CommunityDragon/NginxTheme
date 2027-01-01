// The page's address, and when the patches came out (src/extensions/numbers/state/address.ts,
// src/lib/versions.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  addressOf,
  buildInAddress,
  chipsInAddress,
  picksFrom,
  picksInAddress,
} from "../../src/extensions/numbers/state/address.ts";
import { releaseTimes, versionBefore, versionShown, versionsOf } from "../../src/lib/versions.ts";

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
    "?view=numbers&show=units",
    "?view=numbers&unit=peak_fox",
    "?view=numbers&as=table&sort=-health",
    "?view=numbers&since=15.1&as=side&sort=armor&compare=ahri,syndra",
    "?view=numbers&show=items&mode=ARAM&as=table&sort=worth",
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
  assert.equal(addressOf(picksFrom(ahri, { kind: "units" })), "?view=numbers&show=units");
});

test("a unit has the game mode in its address, by a name that only units know", () => {
  const baron = picksOf("?view=numbers&unit=sru_baron&mode=urf");
  assert.equal(addressOf(baron), "?view=numbers&unit=sru_baron&mode=urf");
  assert.equal(
    addressOf(picksFrom(baron, { key: "sru_dragon" })),
    "?view=numbers&unit=sru_dragon&mode=urf",
  );
  assert.equal(addressOf(picksFrom(baron, { kind: "champions" })), "?view=numbers");
  const arena = picksOf("?view=numbers&champion=ahri&mode=CHERRY");
  assert.equal(
    addressOf(picksFrom(arena, { kind: "units", key: "sru_baron" })),
    "?view=numbers&unit=sru_baron",
  );
});

test("the table keeps its level and what narrows it down", () => {
  const address = "?view=numbers&as=table&only=tank&lane=TOP&level=11";
  const picks = picksOf(address);
  assert.equal(addressOf({ ...picks, ...chipsInAddress() }, buildInAddress()), address);
});

test("a champion's own address has nothing of the table, and the way back leads to it again", () => {
  const table = picksOf("?view=numbers&as=table&sort=-armor&compare=ahri");
  const ashe = picksFrom(table, { key: "ashe" });
  assert.equal(addressOf(ashe), "?view=numbers&champion=ashe");
  assert.equal(addressOf(picksFrom(ashe, {})), "?view=numbers&as=table&sort=-armor&compare=ahri");
});

test("the items show as a table too, in an order of their own, and what has no numbers as tiles", () => {
  const champions = picksOf("?view=numbers&as=table&sort=-armor&compare=ahri");
  assert.equal(
    addressOf(picksFrom(champions, { kind: "items" })),
    "?view=numbers&show=items&as=table",
  );
  assert.equal(addressOf(picksFrom(champions, { kind: "runes" })), "?view=numbers&show=runes");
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

test("the test server's own number is not a version of its own", async () => {
  const listing = (times: Record<string, string>) => {
    const folders = Object.entries(times).map(([name, mtime]) => ({ name, mtime }));
    globalThis.fetch = async () => Response.json(folders);
    return versionsOf("tft", new AbortController().signal);
  };
  const early = await listing({ "19.1": "a", "19.2": "b", "19.3": "c", latest: "b", pbe: "c" });
  assert.deepEqual(early, ["pbe", "19.2", "19.1"]);
  assert.equal(versionShown(early, "latest"), "19.2");
  assert.equal(versionBefore(early, "pbe"), "19.2");
  assert.equal(versionBefore(early, "19.3"), "19.2");
  assert.equal(versionBefore(early, "19.1"), "");

  // until the next one comes, both servers have the same
  const late = await listing({ "19.2": "b", "19.3": "c", latest: "c", pbe: "c" });
  assert.deepEqual(late, ["pbe", "19.3", "19.2"]);
});

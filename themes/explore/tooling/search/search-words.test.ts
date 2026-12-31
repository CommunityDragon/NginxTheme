import assert from "node:assert/strict";
import { test } from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { signal } from "@preact/signals";
import { filtered } from "../../src/lib/filtered.ts";
import { nearestName, spelled } from "../../src/lib/nearest-name.ts";
import { createSearchWords } from "../../src/lib/search-words.ts";

test("the first filter loads search words once and joins ability words to the champion", async (context) => {
  const text = signal("");
  const names = [
    { kind: "champion", key: "jinx", name: "金克丝", search: ["jinkesi"] },
    { kind: "ability", key: "jinx", name: "震荡电磁波" },
  ];
  const fetch = context.mock.method(globalThis, "fetch", async (url: string) =>
    String(url).includes("/names/search/")
      ? Response.json({ ability: { 震荡电磁波: ["zddcb"] } })
      : Response.json({ names, moreSearch: true }),
  );
  const ended = new AbortController();
  const search = createSearchWords({ version: "lol/latest", locale: "zh_cn", text }, ended.signal);
  assert.equal(fetch.mock.callCount(), 0);

  text.value = "jin";
  text.value = "jin kesi";
  await wait(20);
  assert.equal(fetch.mock.callCount(), 2);
  const entry = { thing: "jinx", name: "金克丝", text: "", search: search("champion", "Jinx") };
  for (const query of [text.value, "zddcb"]) {
    assert.deepEqual(
      filtered([entry], () => ({}), { filters: {}, text: query }),
      ["jinx"],
    );
  }
  ended.abort();
});

test("sharing two characters with a spray is not enough for a correction", () => {
  assert.equal(nearestName("快乐风男", [spelled("快乐 喷漆")]), "");
});

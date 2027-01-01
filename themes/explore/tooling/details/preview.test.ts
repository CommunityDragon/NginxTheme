// The text previews of the details panel: a .bin and its .bin.json read the same file, each in its own way.
import assert from "node:assert/strict";
import { test } from "node:test";
import { preview } from "../../src/extensions/details/state/preview.ts";

const FILE = "https://x.y/ahri.bin.json";
const DATE = "2027-01-01 10:00";

test("a .bin shows how many objects it has, and its .bin.json the text", async () => {
  globalThis.fetch = async () => new Response('{"a":{"b":1},"c":{"d":2}}');
  const [count, text] = await Promise.all([preview(FILE, DATE, true), preview(FILE, DATE, false)]);
  assert.deepEqual(count, { count: 2 });
  assert.ok("html" in text);
});

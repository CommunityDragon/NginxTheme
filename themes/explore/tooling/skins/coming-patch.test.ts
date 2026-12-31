// The heading of what the test server has: the number of its patch, also on a first visit.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { setImmediate } from "node:timers/promises";
import { createComingPatch } from "../../src/extensions/skins/state/coming-patch.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

/** the addresses that are asked for, all with this answer */
function answering(answer: () => Response) {
  const asked: string[] = [];
  globalThis.fetch = async (address) => {
    asked.push(String(address));
    return answer();
  };
  return asked;
}

/** the number on a page, with what the browser has stored */
function comingOn(version: string, stored: Record<string, string> = {}) {
  const CD = { getStored: () => JSON.stringify(stored) } as unknown as CDGlobal;
  return createComingPatch(CD, version, new AbortController().signal);
}

test("a number that is stored is there at once", () => {
  const asked = answering(() => Response.error());
  assert.equal(comingOn("lol/pbe", { "lol/pbe": "17.1.849" }).value, "17.1");
  assert.deepEqual(asked, []);
});

test("a first visit asks for the number", async () => {
  const asked = answering(() => Response.json({ version: "17.1.849+branch.releases-17-1" }));
  const coming = comingOn("lol/pbe");
  await setImmediate();
  assert.equal(coming.value, "17.1");
  assert.deepEqual(asked, ["/lol/pbe/content-metadata.json"]);
});

test("without the file there is no number, and other patches do not ask", async () => {
  const asked = answering(() => new Response("", { status: 404 }));
  const coming = comingOn("lol/pbe");
  comingOn("lol/latest");
  await setImmediate();
  assert.equal(coming.value, "");
  assert.equal(asked.length, 1);
});

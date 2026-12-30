// What a pasted id of VALORANT finds (src/extensions/search/state/id-thing.ts).
import assert from "node:assert/strict";
import { test } from "node:test";

Object.assign(globalThis, { window: { CD: { lang: "en", disabledExtensions: {} } } });
const { idIn, thingOfId } = await import("../../src/extensions/search/state/id-thing.ts");

const VERSION = "val/latest";
const NEVER = new AbortController().signal;

/** a readable id: the same letter all the way */
const id = (letter: string) => [8, 4, 4, 4, 12].map((length) => letter.repeat(length)).join("-");

const files: Record<string, unknown> = {
  "uuids.json": {
    uuids: {
      [id("a")]: { kind: "skins", id: "ak_oni2" },
      [id("b")]: { kind: "skins", id: "ak_oni2", colour: "ak_oni2_v1" },
      [id("c")]: { kind: "agents", id: "wushu", ability: "Q" },
      [id("d")]: { kind: "seasons", id: "act2" },
      [id("e")]: { kind: "events", id: "event_2025lny" },
      [id("f")]: { kind: "missions", id: "week6" },
      [id("1")]: { kind: "cards", id: "playercard_cnyear3" },
      [id("2")]: { kind: "bundles", id: "storefrontitem_oni" },
    },
  },
  "names/en_us.json": {
    names: [
      { kind: "agent", key: "wushu", name: "Jett" },
      { kind: "ability", key: "wushu/Q", name: "Updraft", about: "Jett" },
      { kind: "skin", key: "ak_oni2", name: "Oni Vandal", about: "Vandal", icon: "oni.png" },
    ],
  },
  "seasons/en_us.json": {
    seasons: [
      { id: "episode1", type: "episode", name: "EPISODE 1", title: "", parent: null },
      { id: "act2", type: "act", name: "ACT II", title: "", parent: "episode1" },
    ],
  },
  "events/en_us.json": { events: [{ id: "event_2025lny", name: "" }] },
};

globalThis.fetch = (async (url: string) => {
  const file = files[url.slice(`/${VERSION}/cdragon/`.length)];
  return new Response(JSON.stringify(file ?? {}), { status: file ? 200 : 404 });
}) as typeof fetch;

const find = (letter: string) => thingOfId(VERSION, id(letter), NEVER);

test("only the versions of VALORANT know ids, in small and in capital letters", () => {
  assert.equal(idIn(VERSION, ` ${id("a").toUpperCase()}`), id("a"));
  assert.equal(idIn("lol/latest", id("a")), undefined);
  assert.equal(idIn(VERSION, "oni vandal"), undefined);
});

test("an id finds its thing as the search by name does", async () => {
  const skin = { name: "Oni Vandal", about: "Vandal", icon: "oni.png" };
  assert.deepEqual(await find("a"), { ...skin, kind: "skin", key: "ak_oni2" });
  assert.deepEqual(await find("b"), { ...skin, kind: "colour", key: "ak_oni2/ak_oni2_v1" });
  assert.deepEqual(await find("c"), {
    kind: "ability",
    key: "wushu/Q",
    slot: "Q",
    name: "Updraft",
    about: "Jett",
  });
});

test("an act is found with its season, and what has no name by its own id", async () => {
  assert.equal((await find("d"))?.name, "EPISODE 1 // ACT II");
  assert.equal((await find("e"))?.name, "event_2025lny");
  assert.deepEqual(await find("1"), {
    kind: "card",
    key: "playercard_cnyear3",
    name: "playercard_cnyear3",
  });
});

test("nothing for what has no page, and for an id that is not there", async () => {
  assert.equal(await find("f"), undefined);
  assert.equal(await find("9"), undefined);
});

test("a file that cannot be loaded is not the same as nothing", async () => {
  await assert.rejects(find("2"));
});

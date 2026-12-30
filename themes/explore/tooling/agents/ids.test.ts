// The search by id (src/lib/valorant-ids.ts and src/extensions/agents/state/id-search.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { signal } from "@preact/signals";
import type { Library } from "../../src/extensions/agents/state/library.ts";
import { smallVersion } from "./fixture.ts";

const { nameWithId, ownerOfId, partWithId, thingWithId, uuidIn } = await import(
  "../../src/lib/valorant-ids.ts"
);
const { createIdSearch } = await import("../../src/extensions/agents/state/id-search.ts");

const SKIN = "34306910-4783-d3be-134a-6ea547cf8098";
const MISSION = "00a2a5eb-4eb5-8938-05e1-cbbd369f763a";
const UNKNOWN = "00000000-0000-0000-0000-000000000000";

const uuids = {
  [SKIN]: { kind: "skins", id: "ak_prism", colour: "ak_prism_v1" },
  [MISSION]: { kind: "missions", id: "week6_useultimate" },
};

let asked = 0;
globalThis.fetch = (async (url: string) => {
  asked += 1;
  return url.startsWith("/val/latest/")
    ? new Response(JSON.stringify({ uuids }))
    : new Response("", { status: 404 });
}) as typeof fetch;

test("only a whole id is one, in small or in capital letters", () => {
  assert.equal(uuidIn(` ${SKIN.toUpperCase()} `), SKIN);
  assert.equal(uuidIn(SKIN.slice(0, -1)), undefined);
  assert.equal(uuidIn("oni vandal"), undefined);
});

test("the list is loaded once, and a version without it has no ids", async () => {
  assert.deepEqual(await ownerOfId("val/latest", SKIN), uuids[SKIN]);
  assert.equal(await ownerOfId("val/latest", UNKNOWN), undefined);
  assert.equal(asked, 1);
  assert.equal(await ownerOfId("val/08.09.00.2521387", SKIN), undefined);
});

test("an id leads to a page with what is picked there, or says what it is", () => {
  assert.deepEqual(thingWithId(uuids[SKIN]), { kind: "skins", id: "ak_prism" });
  assert.deepEqual(partWithId(uuids[SKIN]), { name: "colour", id: "ak_prism_v1" });
  assert.deepEqual(partWithId({ kind: "agents", id: "wushu", ability: "Q" }), {
    name: "ability",
    id: "Q",
  });

  assert.equal(thingWithId(uuids[MISSION]), undefined);
  assert.equal(nameWithId(uuids[MISSION]), "week6_useultimate");
  assert.equal(
    nameWithId({ kind: "maps", id: null, name: null, asset: "Maps/BaseMap" }),
    "BaseMap",
  );
});

test("the filter finds what an id belongs to, and says so when there is nothing", async () => {
  const library = {
    ...smallVersion(),
    loaded: signal(new Set(["skins"])),
    has: () => true,
    want: async () => undefined,
  } as unknown as Library;
  const search = createIdSearch(library, new AbortController().signal);
  const text = signal("oni");
  search.follow(text);
  assert.equal(search.result.value, undefined);

  const resultFor = async (typed: string) => {
    text.value = typed;
    assert.equal(search.result.value?.status, "waiting");
    await new Promise((resolve) => setTimeout(resolve));
    return search.result.value;
  };
  const found = await resultFor(SKIN.toUpperCase());
  const [skin] = library.lists.skins.value;
  assert.deepEqual(found, {
    status: "found",
    listed: { kind: "skins", thing: skin },
    part: "colour:ak_prism_v1",
  });
  assert.deepEqual(await resultFor(MISSION), { status: "other", name: "week6_useultimate" });
  assert.deepEqual(await resultFor(UNKNOWN), { status: "none" });
});

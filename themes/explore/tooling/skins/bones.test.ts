// Whether the model of a skin has bones, which is what its folder says.
import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { bonesAmong, hasBones } from "../../src/extensions/skins/state/bones.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

test("a model with its skeleton can move, and one without cannot", () => {
  assert.equal(bonesAmong(["zenith.skn", "zenith.skl", "zenith_tx_cm.png"]), true);
  assert.equal(bonesAmong(["Zenith_Skin01.SKN", "zenith_tx_cm.png"]), false);
});

test("a folder without a model says nothing", () => {
  assert.equal(bonesAmong(["zenithloadscreen.png"]), undefined);
  assert.equal(bonesAmong([]), undefined);
});

test("the skin's own folder is asked", async () => {
  const asked: string[] = [];
  globalThis.fetch = async (address) => {
    asked.push(String(address));
    return Response.json([{ name: "zenith.skn" }]);
  };
  const folder = "game/assets/characters/zenith/skins/base/";
  assert.equal(await hasBones("lol/16.1", folder, new AbortController().signal), false);
  assert.deepEqual(asked, [`/json/lol/16.1/${folder}`]);
});

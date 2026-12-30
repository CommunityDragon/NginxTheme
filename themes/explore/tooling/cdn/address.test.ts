// The addresses of the short links page, those of the page before it included.
import assert from "node:assert/strict";
import { test } from "node:test";
import { address } from "../list-library.ts";

const { createAddress, partOf, PATTERNS, pickedIn, START } = await import(
  "../../src/extensions/cdn/state/address.ts"
);
const { LEAGUE } = await import("../../src/extensions/cdn/state/games/league.ts");
const { VALORANT } = await import("../../src/extensions/cdn/state/games/valorant.ts");

const league = createAddress(LEAGUE);
const valorant = createAddress(VALORANT);

function placeAt(search: string, hash = "", { read } = league) {
  Object.assign(address, { search, hash });
  const { kind, key, part, text } = read();
  return { kind, key, text, ...pickedIn(part) };
}

const PLAIN = { key: "", text: "", link: "", variant: "", language: "", form: "", isFixed: false };

test("the plain address is the start", () => {
  assert.deepEqual(placeAt("?view=cdn"), { ...PLAIN, kind: START });
  assert.equal(
    league.write({ kind: START, key: "", filters: {}, text: "", part: "" }),
    "?view=cdn",
  );
});

test("every list, every thing and what is picked on its page come back from their address", () => {
  const part = partOf({ link: "ability-icon/q", form: "id", isFixed: true });
  for (const { kinds, read, write } of [league, valorant]) {
    for (const kind of kinds) {
      const list = { kind, key: "", filters: {}, text: "ah", part: "" };
      Object.assign(address, { search: write(list), hash: "" });
      assert.deepEqual(read(), list);
    }
  }
  const thing = { kind: "agent", key: "wushu", filters: {}, text: "", part };
  const written = valorant.write(thing);
  assert.equal(written, "?view=cdn&agent=wushu&link=ability-icon/q&by=id&fixed=1");
  Object.assign(address, { search: written, hash: "" });
  assert.deepEqual(valorant.read(), thing);
});

test("the skin of a champion is picked on the champion's page, and one of VALORANT has its own", () => {
  assert.deepEqual(placeAt("?view=cdn&champion=Ahri&skin=7"), {
    ...PLAIN,
    kind: "champion",
    key: "Ahri",
    variant: "7",
  });
  assert.deepEqual(placeAt("?view=cdn&skin=103007"), {
    ...PLAIN,
    kind: "champion",
    key: "103",
    variant: "7",
  });
  assert.deepEqual(placeAt("?view=cdn&skin=ak_dragon", "", valorant), {
    ...PLAIN,
    kind: "skin",
    key: "ak_dragon",
  });
});

test("an ability leads to its link on the page of who has it", () => {
  assert.deepEqual(placeAt("?view=cdn&ability=wushu/Q", "", valorant), {
    ...PLAIN,
    kind: "agent",
    key: "wushu",
    link: "ability-icon/q",
  });
});

test("the addresses of the page before this one lead to the same link", () => {
  const ahri = { ...PLAIN, kind: "champion", key: "ahri" };
  assert.deepEqual(placeAt("?view=cdn", "#centered"), { ...ahri, link: "splash-art/centered" });
  assert.deepEqual(placeAt("?view=cdn", "#square"), { ...ahri, link: "square" });
  assert.deepEqual(placeAt("?view=cdn", "#ability"), { ...ahri, link: "ability-icon/q" });
  assert.equal(placeAt("?view=cdn", "#profile").kind, "profile-icon");
  assert.equal(placeAt("?view=cdn", "#something").kind, START);
});

test("what no game has is the start", () => {
  assert.equal(placeAt("?view=cdn&show=nothing").kind, START);
  assert.equal(placeAt("?view=cdn&show=patterns").kind, PATTERNS);
});

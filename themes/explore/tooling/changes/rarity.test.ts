// What a rarity is called on a page that is not English (src/lib/changes/names.ts).
import assert from "node:assert/strict";
import { test } from "node:test";

Object.assign(globalThis, { window: { CD: { lang: "de" } } });
const { rarityName } = await import("../../src/lib/changes/names.ts");

const t = ((key: string) => (key === "rarity_epic" ? "Episch" : key)) as never;

test("the files' own word comes first, then the page's, then the English one", () => {
  assert.equal(rarityName({ en: "Epic", own: "Epische Karte" }, t), "Epische Karte");
  assert.equal(rarityName({ en: "Epic" }, t), "Episch");
  assert.equal(rarityName({ en: "Never seen" }, t), "Never seen");
});

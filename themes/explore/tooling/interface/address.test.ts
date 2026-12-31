// The addresses of the interface's pages, and which versions have its files.
import assert from "node:assert/strict";
import { test } from "node:test";
import { address } from "../list-library.ts";

const { addressOf, KINDS, partIn, pickOf, placeInAddress } = await import(
  "../../src/extensions/interface/state/address.ts"
);
const { hasInterface, interfaceFile, interfaceFolder } = await import(
  "../../src/lib/interface-url.ts"
);

const placeAt = (search: string) => {
  address.search = search;
  return placeInAddress();
};

test("the plain page shows the pictures", () => {
  const place = { kind: "pictures", key: "", filters: {}, text: "", part: "" };
  assert.deepEqual(placeAt("?view=interface"), place);
  assert.equal(addressOf({ kind: "pictures", key: "" }), "?view=interface");
});

test("an id keeps its slashes in the address, and comes back from it", () => {
  for (const kind of KINDS) {
    const place = { kind, key: "assets/ux/folds/paper", filters: {}, text: "", part: "" };
    assert.ok(addressOf(place).endsWith("=assets/ux/folds/paper"));
    assert.deepEqual(placeAt(addressOf(place)), place);
  }
  assert.equal(placeAt("?view=interface&picture=assets%2Fux%2Fpaper").key, "assets/ux/paper");
});

test("the filters, the text and the marked part are in the address", () => {
  const list = "?view=interface&game=tft&patch=new&mode=paperfold&on=foldshop&q=gold";
  const place = placeAt(list);
  assert.deepEqual(place.filters, {
    game: ["tft"],
    patch: ["new"],
    mode: ["paperfold"],
    on: ["foldshop"],
  });
  assert.equal(addressOf(place), list);

  const screen = "?view=interface&screen=foldshop&part=fold_button";
  assert.equal(partIn(placeAt(screen).part), "fold_button");
  assert.equal(addressOf(placeAt(screen)), screen);
  assert.equal(partIn(pickOf("fold_button")), "fold_button");
  assert.equal(partIn(pickOf("")), "");
});

test("a version of Teamfight Tactics has the interface of the League patch that it is tied to", () => {
  const folders = {
    "lol/latest": "lol/latest",
    "lol/pbe": "lol/pbe",
    "lol/12.12": "lol/12.12",
    "lol/16.24": "lol/16.24",
    "tft/latest": "lol/latest",
    "tft/pbe": "lol/pbe",
    "lol/12.11": "",
    "lol/9.1": "",
    "tft/19.2": "",
    "val/latest": "",
    lol: "",
  };
  for (const [version, folder] of Object.entries(folders)) {
    assert.equal(interfaceFolder(version), folder, version);
    assert.equal(hasInterface(version), folder !== "", version);
  }
  assert.equal(
    interfaceFile("lol/latest", "screens/foldshop.json"),
    "/lol/latest/cdragon/interface/screens/foldshop.json",
  );
});

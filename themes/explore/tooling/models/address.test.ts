// The addresses of the 3D models of Teamfight Tactics.
import assert from "node:assert/strict";
import { test } from "node:test";
import { address } from "../list-library.ts";

const { addressOf, KINDS, placeInAddress } = await import(
  "../../src/extensions/models/state/address.ts"
);
const { hasModels, modelPageUrl } = await import("../../src/lib/tft-models.ts");

const placeAt = (link: string) => {
  const { search, hash } = new URL(link, "https://explore.example/tft/latest/");
  Object.assign(address, { search, hash });
  return placeInAddress();
};

const place = { kind: "champions", key: "", filters: {}, text: "", part: "" } as const;

test("the plain page shows the champions", () => {
  assert.deepEqual(placeAt("?view=models"), place);
  assert.equal(addressOf(place), "?view=models");
});

test("every list and a model come back from their address", () => {
  for (const kind of KINDS.filter((one) => one !== "models")) {
    const list = { ...place, kind, text: "ahri" };
    assert.deepEqual(placeAt(addressOf(list)), list);
  }
  const model = { ...place, kind: "models", key: "elise19" } as const;
  assert.equal(addressOf(model), "?view=models&model=elise19");
  assert.deepEqual(placeAt(addressOf(model)), model);
});

test("the animation is in the hash", () => {
  const playing = { ...place, kind: "models", key: "elise19", part: "AS_Elise Run+1" } as const;
  const link = addressOf(playing);
  assert.ok(link.startsWith("?view=models&model=elise19#clip="));
  assert.deepEqual(placeAt(link), playing);
  // a list plays nothing
  assert.equal(placeAt("?view=models&show=arenas#clip=Run").part, "");
});

test("the versions with models have links to them", () => {
  for (const version of ["tft/latest", "tft/pbe", "tft/19.2", "tft/19.10", "tft/20.1"]) {
    assert.equal(hasModels(version), true, version);
  }
  for (const version of ["tft/19.1", "tft/18.7", "tft", "lol/latest", "val/19.2"]) {
    assert.equal(hasModels(version), false, version);
  }
  assert.equal(modelPageUrl("tft/latest", "elise"), "/tft/latest/?view=models&model=elise");
});

test("a page that is turned off has no links to it", () => {
  const { CD } = window;
  Object.assign(CD.disabledExtensions, { models: true });
  assert.equal(hasModels("tft/latest"), false);
  Object.assign(CD.disabledExtensions, { models: false });
});

// The addresses of the 3D models of each game.
import assert from "node:assert/strict";
import { test } from "node:test";
import { address } from "../list-library.ts";

const { createModelAddress, lookIn, partOf } = await import(
  "../../src/extensions/models/state/address.ts"
);
const { hasModels, modelPageUrl } = await import("../../src/lib/models-url.ts");

const LISTS = ["champions", "monsters", "legends", "arenas"].map((id) => ({ id }));
const { kinds, read, write: addressOf } = createModelAddress(LISTS);
const guns = createModelAddress([{ id: "guns", filter: "weapon" }, { id: "buddies" }]);

const goTo = (link: string) => {
  const { search, hash } = new URL(link, "https://explore.example/tft/latest/");
  Object.assign(address, { search, hash });
};

const placeAt = (link: string) => {
  goTo(link);
  return read();
};

const place = { kind: "champions", key: "", filters: {}, text: "", part: "" } as const;

test("the plain page shows the champions", () => {
  assert.deepEqual(placeAt("?view=models"), place);
  assert.equal(addressOf(place), "?view=models");
});

test("every list and a model come back from their address", () => {
  for (const kind of kinds.filter((one) => one !== "models")) {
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

test("a colour is in the address, beside the animation", () => {
  const part = partOf({ colour: "ak_oni_v1", clip: "Idle" });
  assert.deepEqual(lookIn(part), { colour: "ak_oni_v1", clip: "Idle" });
  assert.deepEqual(lookIn("Idle"), { colour: "", clip: "Idle" });

  const model = { ...place, kind: "models", key: "ak_oni", part };
  const link = guns.write(model);
  assert.equal(link, "?view=models&model=ak_oni&colour=ak_oni_v1#clip=Idle");
  goTo(link);
  assert.deepEqual(guns.read(), model);
});

test("a model keeps the gun it was found by, for the way back", () => {
  const model = { ...place, kind: "models", key: "ak_oni", filters: { of: ["ak"] } };
  assert.equal(guns.write(model), "?view=models&model=ak_oni&of=ak");
  assert.equal(guns.write({ ...model, kind: "guns", key: "" }), "?view=models&of=ak");
  // there are no guns among the buddies
  assert.equal(guns.write({ ...model, kind: "buddies", key: "" }), "?view=models&show=buddies");
});

test("the versions with models have links to them", () => {
  const WITH = [
    ...["tft/latest", "tft/pbe", "tft/19.2", "tft/19.10", "tft/20.1"],
    ...["val/latest", "val/13.11.00.6022148", "val/13.12.00.1", "val/14.00.00.1"],
    ...["2xko/latest", "2xko/1.3.3", "2xko/1.3.10", "2xko/1.4.0", "2xko/2.0.1"],
    ...["lor/latest", "lor/7.11.16", "lor/7.11.40", "lor/7.12.3", "lor/8.01.12", "lor/10.00.5"],
  ];
  for (const version of WITH) {
    assert.equal(hasModels(version), true, version);
  }
  const WITHOUT = [
    ...["tft/19.1", "tft/18.7", "tft", "lol/latest"],
    ...["val/13.10.00.1", "val/12.11.00.1", "2xko/1.3.2", "2xko/1.2.9"],
    ...["lor/7.11.15", "lor/7.10.15", "lor/6.12.18", "lor/1.11.18", "lor/7.1.30"],
  ];
  for (const version of WITHOUT) {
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

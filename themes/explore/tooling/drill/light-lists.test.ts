// The light lists of the fire drill (tooling/drill/light-lists.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { lightOf } from "./light-lists.ts";

const whole = {
  version: "99.1",
  skins: [
    { id: "1", story: "long", colours: [{ id: "red", uuid: "a" }], picture: null },
    {
      id: "invented",
      story: "longer",
      colours: [{ id: "new", uuid: "b" }],
      picture: { small: "c" },
      sparkles: true,
    },
  ],
};

test("an invented thing has the fields that the others have in a light list", () => {
  const light = {
    version: "16.1",
    light: true,
    skins: [
      { id: "0", colours: [] },
      { id: "1", colours: [{ id: "red" }], picture: null },
    ],
  };
  assert.deepEqual(lightOf(whole, light, "skins"), {
    version: "99.1",
    light: true,
    skins: [
      { id: "1", colours: [{ id: "red" }], picture: null },
      { id: "invented", colours: [{ id: "new" }], picture: { small: "c" } },
    ],
  });
});

test("what only the light list says of a thing stays", () => {
  const models = [
    { key: "elise19", id: "elise", pictures: ["a"] },
    { key: "elise19_spider", id: "elise", pictures: ["a"] },
    { key: "invented", id: "elise", pictures: ["b"] },
  ];
  const light = {
    light: true,
    models: [
      { key: "elise19", id: "elise" },
      { key: "elise19_spider", id: "elise", look: "elise19" },
    ],
  };
  assert.deepEqual(lightOf({ models }, light, "models"), {
    light: true,
    models: [
      { key: "elise19", id: "elise" },
      { key: "elise19_spider", id: "elise", look: "elise19" },
      { key: "invented", id: "elise" },
    ],
  });
});

test("a site that answers with the whole list gets the whole one", () => {
  assert.equal(lightOf(whole, { skins: [] }, "skins"), whole);
});

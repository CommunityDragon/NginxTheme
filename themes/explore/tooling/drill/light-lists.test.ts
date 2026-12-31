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

test("a site that answers with the whole list gets the whole one", () => {
  assert.equal(lightOf(whole, { skins: [] }, "skins"), whole);
});

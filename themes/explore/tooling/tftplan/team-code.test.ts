// The game's own code of a team.
import assert from "node:assert/strict";
import { test } from "node:test";
import { readTeamCode, teamCode } from "../../src/lib/tft-team.ts";

test("a team is ten numbers and its set", () => {
  assert.equal(teamCode([1021, 1001], "19"), "023fd3e9000000000000000000000000TFTSet19");
  assert.equal(teamCode(Array(12).fill(4095), "19"), `02${"f".repeat(30)}TFTSet19`);
});

test("a code gives the same numbers back", () => {
  assert.deepEqual(readTeamCode(teamCode([1021, 1001], "19")), {
    numbers: [1021, 1001],
    set: "19",
  });
  // the example in League's client
  const example = readTeamCode(" 022e32f731f31e2ed2e12eb2ee2fc000TFTSet14\n");
  assert.deepEqual([example?.numbers.length, example?.numbers[0], example?.set], [9, 739, "14"]);
});

test("another text is no code", () => {
  const eleven = `02${"001".repeat(11)}TFTSet19`;
  for (const text of [
    eleven,
    "",
    "TFTSet19",
    "02TFTSet19",
    "023fdTFTSet",
    "https://example.com/023fd",
  ]) {
    assert.equal(readTeamCode(text), null, text);
  }
});

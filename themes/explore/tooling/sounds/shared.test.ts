// The titles the voice lines page (src/extensions/sounds) gives to banks that are no champion's.
import assert from "node:assert/strict";
import { test } from "node:test";
import { banksByGroup, titleOfBank } from "../../src/extensions/sounds/state/shared.ts";

test("a bank's title is made of its name in the files", () => {
  const cases: [string, string][] = [
    ["Announcer_Global_Female1_VO", "Global · Female 1"],
    ["NPC_Map11_Atakhan_VO", "Summoner's Rift · Atakhan"],
    ["MUS_Map11UltBook", "Summoner's Rift · Ult Book"],
    ["MODE_TFT_Set16_Champs_VO", "Set 16 · Champs"],
    ["PetUmbra_RPG_SFX", "Umbra · RPG"],
    ["MUS_Map999", "Map 999"],
  ];
  for (const [name, title] of cases) {
    assert.equal(titleOfBank(name), title);
  }
});

test("banks are listed by group, the groups in a fixed order", () => {
  const bank = (id: string, group: string) => ({ id, name: id, group, kind: "voice" as const });
  const groups = banksByGroup([
    bank("mus_b", "music"),
    bank("npc_x", "monsters"),
    bank("mus_a", "music"),
  ]);
  assert.deepEqual(
    groups.map(({ group, banks }) => [group, ...banks.map(({ id }) => id)]),
    [
      ["music", "mus_a", "mus_b"],
      ["monsters", "npc_x"],
    ],
  );
});

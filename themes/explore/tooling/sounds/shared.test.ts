// The titles the voice lines page (src/extensions/sounds) gives to banks that are no champion's.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  banksByGroup,
  officialNames,
  titleOfBank,
} from "../../src/extensions/sounds/state/shared.ts";

test("a bank's title is made of its name in the files", () => {
  const cases: [string, string][] = [
    ["Announcer_Global_Female1_VO", "Global · Female 1"],
    ["NPC_Map11_Atakhan_VO", "Summoner's Rift · Atakhan"],
    ["MUS_Map11UltBook", "Summoner's Rift · Ult Book"],
    ["MODE_TFT_Set16_Champs_VO", "Set 16 · Champs"],
    ["PetUmbra_RPG_SFX", "Umbra · RPG"],
    ["TFT_ArenaSkin_Set5_5_Kitchen_SFX", "TFT · Arena Skin · Set 5.5 · Kitchen"],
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

test("companions and wards have the game's own names", () => {
  const bank = (name: string, group: string) => ({
    id: name.toLowerCase(),
    name,
    group,
    kind: "effects" as const,
  });
  const companion = (speciesName: string, name: string, file: string) => ({
    speciesName,
    name,
    loadoutsIcon: `/lol-game-data/assets/ASSETS/Loadouts/Companions/Tooltip_${file}.png`,
  });
  const banks = [
    bank("Pet_AkaliDragon_Base_SFX", "companions"),
    bank("Pet_Hyena_Base_SFX", "companions"),
    bank("Pet_ChibiEkko_FireLight_SFX", "companions"),
    bank("PetUmbra_Band_SFX", "companions"),
    bank("Pet_New_Base_SFX", "companions"),
    bank("ITEMS_SightWard_Skin10", "wards"),
    bank("MUS_Umbra_Band", "music"),
  ];
  const names = officialNames(
    banks,
    [
      companion("Ossia", "Beatmaker Ossia", "AkaliDragon_Beatmaker_Tier1"),
      companion("Pompayena", "Puppy Pompayena", "Hyena_Base_Puppy_Tier1"),
      companion("Pompayena", "Pompayena", "Hyena_Base_Classic_Tier1"),
      companion("Ekko", "Chibi Firelight Ekko", "ChibiEkko_FireLight_Tier1"),
      companion("Umbra", "Disco Umbra", "Umbra_Band_Disco_Tier1"),
      companion("Umbra", "Emo Umbra", "Umbra_Band_Emo_Tier1"),
    ],
    [{ id: 10, name: "Starcall Ward", wardImagePath: "/wardHero_10.png" }],
  );
  assert.deepEqual(
    [...names].map(([id, { title }]) => [id, title]),
    [
      ["pet_akalidragon_base_sfx", "Ossia"],
      ["pet_hyena_base_sfx", "Pompayena"],
      ["pet_chibiekko_firelight_sfx", "Chibi Firelight Ekko"],
      ["petumbra_band_sfx", "Umbra · Band"],
      ["items_sightward_skin10", "Starcall Ward"],
    ],
  );
  const [music, companions] = banksByGroup(banks, names);
  assert.equal(music.banks[0].lang, "en");
  assert.deepEqual(
    companions.banks.map(({ title }) => title),
    ["Chibi Firelight Ekko", "New · Base", "Ossia", "Pompayena", "Umbra · Band"],
  );
});

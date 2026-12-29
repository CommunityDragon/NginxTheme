// What the keys of the game's texts are about (src/extensions/changes/state/text-keys.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { createKeyReader } from "../../src/extensions/changes/state/text-keys.ts";

const subjectOf = createKeyReader({
  champions: [
    { key: "ahri", id: 103 },
    { key: "vi", id: 254 },
    { key: "viktor", id: 112 },
    { key: "leesin", id: 64 },
    { key: "talon", id: 91 },
    { key: "udyr", id: 77 },
  ],
  runes: new Set(["8112"]),
  augments: new Set(["fortified"]),
});

/** "champions ahri Q", and "-" for a part that is not there */
const read = (key: string) => {
  const { group, champion, slot, thing, mode } = subjectOf(key);
  return [group, champion, slot, thing, mode].map((part) => part ?? "-").join(" ");
};

test("abilities belong to their champion", () => {
  assert.equal(read("spell_ahriq_tooltip"), "champions ahri Q - -");
  assert.equal(read("game_character_lore_ahri"), "champions ahri - - -");
  assert.equal(read("spell_talonpassive_summary"), "champions talon P - -");
  assert.equal(read("generatedtip_spell_ahriq_tooltip"), "champions ahri Q - -");
});

test("a champion with another name in the files", () => {
  assert.equal(read("spell_blindmonkqone_name"), "champions leesin - - -");
});

test("a short name is not found inside other words", () => {
  assert.equal(read("spell_viq_name"), "champions vi Q - -");
  assert.equal(read("spell_viktorq_name"), "champions viktor Q - -");
  assert.equal(read("spell_visionward_name"), "champions - - - -");
});

test("champions of a mode are apart", () => {
  assert.equal(read("game_character_displayname_jade_talon"), "champions talon - - jade");
  assert.equal(read("game_character_displayname_jadeudyr"), "champions udyr - - jade");
});

test("items, runes and augments", () => {
  assert.equal(read("item_3078_name"), "items - - 3078 -");
  assert.equal(read("buff_8112_tooltip"), "runes - - 8112 -");
  assert.equal(read("perk_tooltip_electrocute"), "runes - - electrocute -");
  assert.equal(read("fortified_tooltip"), "augments - - fortified -");
});

test("skins by the number or the name of their champion", () => {
  assert.equal(read("chroma_description_103085"), "skins ahri - - -");
  assert.equal(read("game_character_skin_displayname_ahri_86"), "skins ahri - - -");
});

test("everything else by how the key begins", () => {
  assert.equal(read("summoner_icon_title_7350"), "collection - - - -");
  assert.equal(read("mission_first_win_title"), "events - - - -");
  assert.equal(read("tft_item_name_deathblade"), "tft - - - -");
  assert.equal(read("options_sound_mastervolume"), "client - - - -");
  assert.equal(read("something_new"), "other - - - -");
  assert.equal(read("{09c5ebc449}"), "unnamed - - - -");
});

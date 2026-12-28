// What the voice lines page (src/extensions/sounds) makes of the game's names for its events.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  inOrder,
  type NamedEvent,
  type Names,
  named,
  namedShared,
  withoutTwins,
} from "../../src/extensions/sounds/state/moments.ts";

const CHAMPIONS: Record<string, string> = { yasuo: "Yasuo", missfortune: "Miss Fortune" };
const NAMES: Names = {
  champion: (key) => CHAMPIONS[key],
  general: "General",
  skin: (number) => `skin ${number}`,
};

/** an event of Ahri's, with recordings by number */
const event = (label: string, ids = [1]): NamedEvent =>
  named(
    {
      name: `Play_vo_Ahri_${label}`,
      label,
      sounds: ids.map((id) => ({ id, seconds: 1, file: `${id}.ogg` })),
    },
    "ahri",
    NAMES,
  );

test("an event's name says its moment and its title", () => {
  const cases: [string, string, string][] = [
    ["Move2DFirst", "move", "First"],
    ["Attack2DGeneral", "attack", "General"],
    ["AhriBasicAttack2_cast3D", "attack", "Basic Attack 2 · cast"],
    ["AhriEMissile_hit3D", "ability", "E Missile · hit"],
    ["AhriQ_cast3D", "ability", "Q · cast"],
    ["Spell3DRCast", "ability", "Spell · R Cast"],
    ["FirstEncounter3DMissFortune", "meet", "Miss Fortune"],
    ["Kill3DYasuoSkin18", "kill", "Yasuo, skin 18"],
    ["Joke3DGeneral", "emote", "Joke"],
    ["Recall3DGeneral", "life", "Recall"],
    ["Ping2DAssistMe", "team", "Ping · Assist Me"],
  ];
  for (const [label, moment, title] of cases) {
    const { moment: foundMoment, title: foundTitle } = event(label);
    assert.deepEqual([foundMoment, foundTitle], [moment, title], label);
  }
});

test("recordings without an event are with the others", () => {
  const nameless = named({ name: "", label: "", sounds: [] }, "ahri", NAMES);
  assert.equal(nameless.moment, "other");
  assert.equal(nameless.title, "General");
});

test("two names for the same recordings are one row, found by either name", () => {
  const events = withoutTwins([
    event("AhriE_cast3D", [3, 4]),
    event("Spell3DECast", [4, 3]),
    event("AhriQ_cast3D", [3]),
  ]);
  assert.deepEqual(
    events.map(({ title, label }) => [title, label]),
    [
      ["E · cast", "AhriE_cast3D Spell3DECast"],
      ["Q · cast", "AhriQ_cast3D"],
    ],
  );
});

test("abilities are in the order of the ability bar", () => {
  const labels = [
    "AhriE_cast3D",
    "Spell3DBasic",
    "AhriR_cast3D",
    "AhriQ_cast3D",
    "AhriPassive_hit",
  ];
  assert.deepEqual(
    inOrder(labels.map((label) => event(label))).map(({ title }) => title),
    ["Passive · hit", "Q · cast", "E · cast", "R · cast", "Spell · Basic"],
  );
});

test("an announcer's events are one group, without the On and the bank's name", () => {
  const shared = (name: string, label: string, bank = "Announcer_Global_Pyke_VO") => {
    const { moment, title } = namedShared({ name, label, sounds: [] }, bank, NAMES);
    return [moment, title];
  };
  assert.deepEqual(shared("Play_vo_Announcer_Global_Pyke_OnAce", "OnAce"), ["any", "Ace"]);
  assert.deepEqual(shared("Play_mus_map11_location_baron", "location_baron"), [
    "any",
    "Location · baron",
  ]);
  const only = "Pet_AkaliDragon_Beatmaker_laugh3d";
  assert.deepEqual(shared(only, only, "Pet_AkaliDragon_Beatmaker_SFX"), ["any", "Laugh"]);
  assert.deepEqual(shared("", "Other"), ["other", "General"]);
  // the first announcers have the team glued to the word
  const old = (label: string) => shared(label, label, "Announcer_Global_Female1_VO")[1];
  assert.equal(old("OnChampionDoubleKillpurple"), "Champion Double Kill Purple Team");
  assert.equal(old("OnKillingSpreeSet1red"), "Killing Spree Set 1 Red Team");
  assert.equal(old("OnTriggered"), "Triggered");
});

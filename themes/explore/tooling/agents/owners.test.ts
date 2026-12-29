// Whose a card, a skin or a title of VALORANT is: only what the makers' folders say.
import assert from "node:assert/strict";
import { test } from "node:test";
import { agents, smallVersion, themes } from "./fixture.ts";

const { createOwners } = await import("../../src/extensions/agents/state/owners.ts");

const { agentOf, themeOf } = createOwners(agents, themes);
const { cards, skins, titles } = smallVersion().lists;

const card = (id: string) => {
  const thing = cards.value.find((one) => one.id === id);
  assert.ok(thing);
  return { kind: "cards", thing } as const;
};

test("a thing in the folder of a skin line belongs to it", () => {
  assert.equal(themeOf(card("card_oni2"))?.id, "theme_oni2");
  assert.equal(agentOf(card("card_oni2")), undefined);
});

test("the folders of the first cards have the agent's English name", () => {
  assert.equal(agentOf(card("card_jett"))?.id, "wushu");
});

test("a card for a mastered agent has the agent in its id", () => {
  assert.equal(agentOf(card("playercard_bloomline_thorne_1"))?.id, "thorne");
});

test("a name alone says nothing", () => {
  assert.equal(agentOf(card("card_jettish")), undefined);
  assert.equal(themeOf(card("card_jettish")), undefined);
});

test("the weapon that comes with an agent is the agent's, and of no skin line", () => {
  const thing = skins.value.find(({ id }) => id === "pistol_gameover");
  assert.ok(thing);
  assert.equal(themeOf({ kind: "skins", thing }), undefined);
  assert.equal(agentOf({ kind: "skins", thing })?.id, "wushu");
});

test("what is in no such folder is nobody's", () => {
  const [thing] = titles.value;
  assert.equal(agentOf({ kind: "titles", thing }), undefined);
  assert.equal(themeOf({ kind: "titles", thing }), undefined);
});

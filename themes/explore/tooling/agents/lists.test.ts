// The lists of the VALORANT agents page: order, filters, headings and choices.
import assert from "node:assert/strict";
import { test } from "node:test";
import { smallVersion } from "./fixture.ts";

const { abilityNamed, choicesOf, entriesOf, foundIn, groupsOf, nameOf, ownedBy, skinsOf } =
  await import("../../src/extensions/agents/state/lists.ts");

const version = smallVersion();
type Kind = Parameters<typeof entriesOf>[1];
type Question = Parameters<typeof foundIn>[1];

const ask = (kind: Kind, rest: Partial<Question> = {}): Question => ({
  kind,
  filters: {},
  text: "",
  ...rest,
});
const found = (kind: Kind, rest?: Partial<Question>) =>
  foundIn(entriesOf(version, kind), ask(kind, rest)).map(({ thing }) => thing.id);
const headings = (kind: Kind, rest?: Partial<Question>) =>
  groupsOf(entriesOf(version, kind), ask(kind, rest)).map(({ id }) => id);

test("the agents are under their roles, in the game's order", () => {
  assert.deepEqual(found("agents"), ["wushu", "thorne"]);
  assert.deepEqual(headings("agents"), ["role_duelist", "role_sentinel"]);
});

test("the skins are under their weapons, the one a weapon comes with first", () => {
  assert.deepEqual(found("skins"), [
    "pistol_gameover",
    "pistol_oni",
    "ak_standard",
    "ak_oni2",
    "ak_prism",
  ]);
  assert.deepEqual(headings("skins"), ["basepistol", "ak"]);
  assert.deepEqual(headings("skins", { filters: { of: ["ak"] } }), ["ak"]);
});

test("the few skins of a skin line or a search are together", () => {
  const filters = { line: ["theme_oni", "theme_oni2"] };
  assert.deepEqual(found("skins", { filters }), ["pistol_oni", "ak_oni2"]);
  assert.deepEqual(headings("skins", { filters }), ["skins"]);
  assert.deepEqual(headings("skins", { text: "oni" }), ["skins"]);
});

test("the ranks are in their order, and the maps with a place on earth first", () => {
  assert.deepEqual(found("ranks"), ["unranked", "iron_1"]);
  assert.deepEqual(found("maps"), ["ascent", "hurm_alley"]);
});

test("the passes are under their types, the newest first, and the gear by the agent's name", () => {
  assert.deepEqual(found("passes"), [
    "contract_party",
    "contract_new",
    "contract_old",
    "contract_wushu",
  ]);
  assert.deepEqual(headings("passes"), ["pass_battlepass", "pass_event", "pass_agent"]);
  assert.deepEqual(headings("collection").slice(0, 2), ["passes", "cards"]);
});

test("a pass is found by what it gives", () => {
  assert.deepEqual(found("passes", { text: "prism vandal" }), ["contract_new"]);
});

test("the acts go back from today, and what is planned stands at the end", () => {
  assert.deepEqual(found("seasons"), ["act_2", "act_1", "act_99"]);
  assert.deepEqual(found("events"), ["event_party"]);
});

test("the text is looked for in the names of abilities, weapons and owners too", () => {
  assert.deepEqual(found("agents", { text: "updraft" }), ["wushu"]);
  assert.deepEqual(found("skins", { text: "vandal prism" }), []);
  assert.deepEqual(found("skins", { text: "prism vandal" }), ["ak_prism"]);
  assert.deepEqual(found("cards", { text: "jett" }), ["card_jettish", "card_jett"]);
});

test("an agent that is found by an ability says which", () => {
  const [, jett] = version.lists.agents.value;
  assert.equal(abilityNamed(jett, "updra")?.slot, "Q");
  assert.equal(abilityNamed(jett, "jett"), undefined);
  assert.equal(abilityNamed(jett, " "), undefined);
});

test("a skin line that came back is one choice, and a filter offers what the other one leaves", () => {
  const entries = entriesOf(version, "skins");
  const lines = (filters: Question["filters"]) =>
    choicesOf(version, entries, "line", filters).map(({ id, name }) => `${name} ${id}`);
  assert.deepEqual(lines({}), [
    "Jett theme_jettagent",
    "Oni theme_oni,theme_oni2",
    "Prism theme_prism",
  ]);
  assert.deepEqual(lines({ of: ["ak"] }), ["Oni theme_oni2", "Prism theme_prism"]);

  const weapons = choicesOf(version, entries, "of", { line: ["theme_prism"] });
  assert.deepEqual(
    weapons.map(({ id }) => id),
    ["ak"],
  );
});

test("a title is called what players see of it", () => {
  const [title] = version.lists.titles.value;
  assert.equal(nameOf({ kind: "titles", thing: title }), "Boss");
});

test("pages have what is theirs", () => {
  const ids = (things: ReturnType<typeof ownedBy>) => things.map(({ thing }) => thing.id);
  assert.deepEqual(ids(ownedBy(version, "skins", "wushu")), ["pistol_gameover"]);
  assert.deepEqual(ids(ownedBy(version, "cards", "wushu")), ["card_jett"]);
  assert.deepEqual(ids(ownedBy(version, "cards", "theme_oni2")), ["card_oni2"]);
  assert.deepEqual(ids(ownedBy(version, "passes", "wushu")), ["contract_wushu"]);
  assert.deepEqual(ids(ownedBy(version, "bundles", "theme_oni2")), [
    "storefrontitem_oni2themebundle",
  ]);
  assert.deepEqual(ids(skinsOf(version, "ak")), ["ak_standard", "ak_oni2", "ak_prism"]);
});

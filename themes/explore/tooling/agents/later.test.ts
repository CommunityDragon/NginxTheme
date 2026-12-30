// What VALORANT got after the page was written: a role, a class of weapons, a type of pass, a reward of an unknown
// kind, a rule (src/extensions/agents/state/lists.ts, names.ts, facts.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { signal } from "@preact/signals";
import type { Library } from "../../src/extensions/agents/state/library.ts";
import type { GameWord } from "../../src/lib/words.ts";
import { known, libraryOf } from "../list-library.ts";

const { entriesOf, foundIn, groupsOf, timeOf } = await import(
  "../../src/extensions/agents/state/lists.ts"
);
const { createOwners } = await import("../../src/extensions/agents/state/owners.ts");
const { hasPage, headingName, kindName, passName } = await import(
  "../../src/extensions/agents/state/names.ts"
);
const { ruleFacts } = await import("../../src/extensions/agents/state/facts.ts");
const { valueText } = await import("../../src/extensions/agents/state/units.ts");

const agent = (id: string, role: string, name = "") => ({
  id,
  name: id,
  role: { id: role, name },
  abilities: [],
});
const pass = (id: string, type: string, kind: string) => ({
  id,
  name: id,
  type,
  of: { kind, id: "somewhere" },
  chapters: [],
});

const laterVersion = (words: GameWord[] = []) => ({
  ...libraryOf<Library>(
    "val/latest",
    {
      agents: [agent("a", "saboteur", "Saboteur"), agent("b", "sentinel"), agent("c", "duelist")],
      weapons: [
        { id: "ak", name: "Vandal", class: { id: "rifle", name: "" } },
        { id: "bow", name: "Longbow", class: { id: "thrown", name: "Thrown Weapons" } },
      ],
      passes: [pass("p", "nightmarket", "places"), pass("q", "event", "events")],
    },
    "",
    words,
  ),
  owners: signal(createOwners([], [])),
});

const t = known(
  ...["role_saboteur", "class_thrown", "pass_nightmarket", "a_nightmarket", "a_charms"],
  ...["n_rounds.livesPerRound", "n_rounds.warmupTime", "wallPenetration_total", "type_beam"],
);
const headings = (library: Library, kind: "agents" | "weapons" | "passes") => {
  const question = { kind, filters: {}, text: "" };
  return groupsOf(entriesOf(library, kind), question).map((group) =>
    headingName(t, library, group),
  );
};

test("a new role, class and type of pass have a heading, after the others", () => {
  const library = laterVersion();
  assert.deepEqual(headings(library, "agents"), [
    "text: role_duelist",
    "text: role_sentinel",
    "Saboteur",
  ]);
  assert.deepEqual(headings(library, "weapons"), ["text: class_rifle", "Thrown Weapons"]);
  assert.deepEqual(headings(library, "passes"), ["text: pass_event", "Nightmarket"]);
  assert.equal(passName(t, library, "nightmarket"), "Nightmarket");
});

test("the files can say the order of the roles, and what a type of pass is called", () => {
  const library = laterVersion([
    { kind: "type", id: "nightmarket", name: "Night Market" },
    { kind: "role", id: "saboteur", name: "Saboteur" },
    { kind: "role", id: "duelist", name: "Duelist" },
  ]);
  const agents = foundIn(entriesOf(library, "agents"), { kind: "agents", filters: {}, text: "" });
  assert.deepEqual(
    agents.map(({ thing }) => thing.id),
    ["a", "c", "b"],
  );
  assert.equal(headings(library, "passes")[1], "Night Market");
  assert.equal(passName(t, library, "nightmarket"), "Night Market");
});

test("a pass of something the page does not know has no time, and what it gives has no page", () => {
  const library = laterVersion();
  assert.equal(timeOf(library, library.lists.passes.value[0]), undefined);
  assert.equal(hasPage("charms"), false);
  assert.equal(kindName(t, "charms"), "Charms");
  assert.equal(kindName(t, "cards"), "text: a_card");
});

test("a new rule has a name, and is no time unless it says so", () => {
  Object.assign(window.CD, { lang: "en" });
  assert.deepEqual(
    ruleFacts(t, "rounds", { livesPerRound: 3, warmupTime: 20, buyTime: 30 }).map(
      ({ name, value }) => `${name}: ${value}`,
    ),
    ["Lives per round: 3", "Warmup time: 20s", "text: n_rounds.buyTime: 30s"],
  );
  assert.equal(valueText(t, "total", { key: "wallPenetration", unit: null }), "Total");
  assert.equal(valueText(t, "beam", { key: "type", unit: null }), "Beam");
});

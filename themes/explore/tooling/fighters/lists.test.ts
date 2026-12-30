// The lists of the 2XKO fighters page: order, filters, headings and choices.
import assert from "node:assert/strict";
import { test } from "node:test";
import { laterVersion, smallVersion } from "./fixture.ts";

const { areAlike, choicesOf, entriesOf, foundIn, groupsOf, moveNamed, ownedBy } = await import(
  "../../src/extensions/fighters/state/lists.ts"
);

const version = smallVersion();
type Kind = Parameters<typeof entriesOf>[1];
type Question = Partial<Omit<Parameters<typeof foundIn>[1], "kind">>;

const found = (kind: Kind, question: Question = {}) =>
  foundIn(entriesOf(version, kind), { kind, filters: {}, text: "", ...question });
const idsOf = (listed: ReturnType<typeof found>) => listed.map(({ thing }) => thing.id);

test("the skins of a fighter are together, its own look first, then the common ones", () => {
  assert.deepEqual(idsOf(found("skins")), ["ahribase", "ahriacademy", "ahriarcade", "viarcade"]);
});

test("what is nobody's comes last", () => {
  assert.deepEqual(idsOf(found("stickers")), ["heart", "thumbs"]);
});

test("the fuses that can be played come first", () => {
  const fuses = found("fighters").filter(({ kind }) => kind === "fuses");
  assert.deepEqual(idsOf(fuses), ["autocombo", "old"]);
});

test("a filter leaves what fits one of its picks, all filters have to fit", () => {
  assert.deepEqual(idsOf(found("skins", { filters: { of: ["vi"] } })), ["viarcade"]);
  assert.deepEqual(idsOf(found("skins", { filters: { rarity: ["epic", "mythic"] } })), [
    "ahriacademy",
    "ahriarcade",
  ]);
  assert.deepEqual(idsOf(found("skins", { filters: { of: ["vi"], rarity: ["epic"] } })), []);
});

test("a list leaves out the filters it does not have", () => {
  const picked = { of: ["ahri"], part: ["hat"], rarity: ["rare"] };
  assert.deepEqual(idsOf(found("stickers", { filters: picked })), ["heart"]);
});

test("the text is looked for in names, and in the names of fighters and moves", () => {
  assert.deepEqual(idsOf(found("skins", { text: "academy" })), ["ahriacademy"]);
  assert.deepEqual(idsOf(found("stickers", { text: "ahri" })), ["heart"]);
  assert.deepEqual(idsOf(found("fighters", { text: "foxfire" })), ["ahri"]);
  assert.deepEqual(idsOf(found("fighters", { text: "enforcer" })), ["vi"]);
});

test("a fighter that is found by a move says which", () => {
  const [ahri] = version.lists.fighters.value;
  assert.equal(moveNamed(ahri, "tail wh")?.id, "tail_whip");
  assert.equal(moveNamed(ahri, "ahri"), undefined);
  assert.equal(moveNamed(ahri, "nine-tailed"), undefined);
  assert.equal(moveNamed(ahri, " "), undefined);
});

test("a move is found by its buttons as players write them", () => {
  const [ahri] = version.lists.fighters.value;
  assert.deepEqual(idsOf(found("fighters", { text: "j2l" })), ["ahri"]);
  assert.equal(moveNamed(ahri, "J.2L")?.id, "claw");
  assert.equal(moveNamed(ahri, "5s1")?.id, "foxfire_blast");
  assert.equal(moveNamed(ahri, "5s")?.id, "foxfire_blast");
  assert.equal(moveNamed(ahri, "2h"), undefined);
});

test("skins are under their fighter, clothes under where they go from top to bottom", () => {
  const headings = (kind: Kind) => groupsOf(version, kind, found(kind)).map(({ id }) => id);
  assert.deepEqual(headings("skins"), ["ahri", "vi"]);
  assert.deepEqual(headings("avatar"), ["part_hat", "part_feet"]);
  assert.deepEqual(headings("collectibles"), ["stickers", "avatar"]);
});

test("a filter offers what its list has, and what is picked", () => {
  const entries = entriesOf(version, "skins");
  assert.deepEqual(choicesOf(version, entries, "of"), ["ahri", "vi"]);
  assert.deepEqual(choicesOf(version, entries, "rarity"), ["epic", "legendary", "mythic"]);
  assert.deepEqual(choicesOf(version, entries, "rarity", ["common"])[0], "common");
});

test("a rarity and a piece of the avatar that came later are after the others, and can be picked", () => {
  const later = laterVersion();
  const skins = entriesOf(later, "skins");
  const clothes = entriesOf(later, "avatar");
  assert.deepEqual(
    skins.map(({ thing }) => thing.thing.id),
    ["ahribase", "ahriarcade", "ahriancient"],
  );
  assert.deepEqual(choicesOf(later, skins, "rarity"), ["mythic", "ancient"]);
  assert.deepEqual(choicesOf(later, clothes, "part"), ["feet", "cape"]);
  assert.deepEqual(
    groupsOf(
      later,
      "avatar",
      clothes.map(({ thing }) => thing),
    ).map(({ id }) => id),
    ["part_feet", "part_cape"],
  );
});

test("the order of the files counts when they have one", () => {
  const told = laterVersion([
    { kind: "rarity", id: "ancient", name: "Ancient" },
    { kind: "rarity", id: "mythic", name: "Mythic" },
  ]);
  assert.deepEqual(choicesOf(told, entriesOf(told, "skins"), "rarity"), ["ancient", "mythic"]);
});

test("filters stay from one kind of collectible to another, and not to the skins", () => {
  assert.equal(areAlike("stickers", "avatar"), true);
  assert.equal(areAlike("collectibles", "stages"), true);
  assert.equal(areAlike("stickers", "skins"), false);
  assert.equal(areAlike("skins", "skins"), true);
});

test("a fighter's page has what is the fighter's", () => {
  assert.deepEqual(idsOf(ownedBy(version, "skins", "vi")), ["viarcade"]);
  assert.deepEqual(ownedBy(version, "skins", null), []);
});

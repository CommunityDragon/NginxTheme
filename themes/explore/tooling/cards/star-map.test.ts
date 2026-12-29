// The constellation as a map (src/extensions/cards/state/star-map.ts), and which things belong together.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Card, Star } from "../../src/extensions/cards/state/files.ts";
import { libraryOf } from "./fixture.ts";

const { neighboursOf, openedBy, starMap } = await import(
  "../../src/extensions/cards/state/star-map.ts"
);
const relations = await import("../../src/extensions/cards/state/relations.ts");

const star = (node: number, ...leadsTo: number[]) =>
  ({ node, star: node < 3 ? node : null, leadsTo, powers: [], items: [] }) as unknown as Star;

/** 1 – 2 – 3 – 5 and 2 – 4 – 5; the line between 2 and 4 is written on 4 */
const stars = [star(1, 2), star(2, 3), star(3, 5), star(4, 2, 5), star(5)];

test("a line leads both ways, whichever star has it", () => {
  assert.deepEqual([...(neighboursOf(stars).get(2) ?? [])].sort(), [1, 3, 4]);
});

test("a star is opened by those that are there without it", () => {
  assert.deepEqual(openedBy(stars, 1), []);
  assert.deepEqual(openedBy(stars, 2), [1]);
  assert.deepEqual(openedBy(stars, 4).sort(), [2, 5]);
  assert.deepEqual(openedBy(stars, 5).sort(), [3, 4]);
});

const at = (node: number, x: number, up: number, ...leadsTo: number[]) =>
  ({ ...star(node, ...leadsTo), position: [x, 5, up] }) as Star;

test("stars from edge to edge are all on the map, on the picture as the game has them", () => {
  const {
    stars: placed,
    lines,
    art,
  } = starMap([at(1, -660, 330, 2), at(2, 660, -330), at(3, 0, 0)]);
  const [first, second, third] = placed;
  assert.deepEqual([third.x, third.y], [0.5, 0.5]);
  assert.ok(first.x < 0.05 && first.y < 0.08 && second.x > 0.95 && second.y > 0.92);
  assert.deepEqual(lines, [[first, second]]);
  // the middle of the picture is under the star at 0, 0
  assert.ok(Math.abs(art.left + art.width / 2 - 0.5) < 1e-9);
  assert.ok(Math.abs(art.top + art.height / 2 - 0.5) < 1e-9);
});

test("a small constellation is seen from closer, in the middle", () => {
  const { stars: placed, art } = starMap([at(1, 200, 100, 2), at(2, 260, 100)]);
  assert.equal(art.width, 2.4);
  assert.ok(Math.abs(placed[0].x + placed[1].x - 1) < 1e-9);
  assert.ok(Math.abs(placed[0].y - 0.5) < 1e-9);
});

test("a constellation in a corner does not show what is far beyond the picture", () => {
  const { stars: placed, art } = starMap([at(1, 640, 330, 2), at(2, 680, 340)]);
  assert.ok(art.left + art.width > 0.85 && art.top < 0.2);
  assert.ok(placed.every(({ x, y }) => x > 0 && x < 1 && y > 0 && y < 1));
});

const card = (id: string, more = {}) => ({
  id,
  name: id,
  type: "unit",
  isChampion: false,
  associatedCards: [],
  alternateCards: [],
  baseCard: null,
  championSpell: null,
  ...more,
});

test("each card that belongs to another stands under one heading", () => {
  const garen = { name: "Garen", isChampion: true };
  const library = libraryOf({
    cards: [
      card("G", { ...garen, associatedCards: ["G1", "T", "S"], championSpell: "S" }),
      card("G1", { ...garen, associatedCards: ["G"] }),
      card("T"),
      card("S", { type: "spell" }),
      card("M", { associatedCards: ["g"] }),
      card("V", { baseCard: "T" }),
    ],
  });
  const related = (id: string) => {
    const own = library.byId.cards.value.get(id.toLowerCase());
    assert.ok(own);
    const headings = Object.entries<Card[]>({ ...relations.relatedCards(library, own) });
    return Object.fromEntries(headings.map(([id, cards]) => [id, cards.map((one) => one.id)]));
  };

  assert.deepEqual(related("G"), {
    levels: ["G1"],
    championSpell: ["S"],
    versions: [],
    makes: ["T"],
    madeBy: ["M"],
  });
  assert.deepEqual(related("T").madeBy, ["G"]);
  assert.deepEqual(related("V").versions, ["T"]);
});

test("a power belongs to the champion whose star gives it, and to those the file names", () => {
  const library = libraryOf({
    champions: [
      { id: "A", constellation: [{ ...star(1), powers: ["P1"] }], starPowers: [], levels: [] },
      {
        id: "B",
        constellation: [],
        starPowers: [],
        levels: [{ level: 4, powers: ["P1"], items: [] }],
      },
      { id: "C", constellation: [], starPowers: [], levels: [] },
    ] as never,
  });
  const holders = relations.holdersOf(library, "P1", ["C"]);
  assert.deepEqual(
    holders.map(({ champion, star: at, level }) => [champion.id, at, level]),
    [
      ["A", 1, undefined],
      ["B", undefined, 4],
      ["C", undefined, undefined],
    ],
  );
});

test("a foe that differs only in its numbers is there once", () => {
  const foe = (id: string, type: string, name: string) => ({
    id,
    type,
    name,
    card: "X",
    adventures: ["one"],
    battles: [{ level: 1, health: 20, mana: 1, powers: ["P1"] }],
  });
  const library = libraryOf({
    encounters: [foe("1", "boss", "Jinx"), foe("2", "boss", "Jinx"), foe("3", "enemy", "Scrapper")],
  });
  assert.equal(relations.foesWith(library, "P1").length, 2);
  const encounters = relations.encountersOf(library, "one");
  assert.deepEqual(
    encounters.map(({ type, foes }) => [type, foes.length, foes[0].length]),
    [
      ["enemy", 1, 1],
      ["boss", 1, 2],
    ],
  );
  assert.deepEqual(relations.encountersOf(library, "other"), []);
});

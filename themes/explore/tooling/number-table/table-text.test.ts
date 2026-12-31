// A table as a text that programs for sheets take.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { NumberColumn, TableThing } from "../../src/lib/number-table.ts";
import { tableText } from "../../src/lib/table-text.ts";

interface Hero extends TableThing {
  speed: number | null;
  crit: number | null;
  mana: number | null;
  worth: number;
  resource?: string;
}

const COLUMNS: NumberColumn<Hero>[] = [
  { id: "speed", name: "Sp\u00adeed", read: ({ speed }) => speed, write: (value) => `${value}/s` },
  { id: "crit", name: "Crit", read: ({ crit }) => crit, write: (value) => `${value * 100}%` },
  {
    id: "mana",
    name: "Mana",
    read: ({ mana }) => mana,
    write: String,
    about: ({ resource }) => resource,
  },
  {
    id: "worth",
    name: "Worth",
    read: ({ worth }) => worth,
    write: (value, hero) => (hero ? `≥ ${value}` : String(value)),
  },
];
const HEROES: Hero[] = [
  { key: "ahri", name: "Ahri", speed: 0.65, crit: 0.25, mana: 418, worth: 1 },
  {
    key: "akali",
    name: "Akali\tK.D.A",
    speed: null,
    crit: null,
    mana: 200,
    worth: 2,
    resource: "Energy",
  },
];

const cellsOf = (text: string) => text.split("\n").map((row) => row.split("\t"));

/** as if the browser belonged to somebody who writes numbers in another way */
function inLanguage(language: string, run: () => void) {
  const own = Intl.NumberFormat;
  class Other extends own {
    constructor() {
      super(language);
    }
  }
  Object.assign(Intl, { NumberFormat: Other });
  try {
    run();
  } finally {
    Object.assign(Intl, { NumberFormat: own });
  }
}

test("a row for each thing, with its id, and a cell for each number", () => {
  inLanguage("en", () => {
    const [heads, ahri, akali] = cellsOf(tableText("Name", COLUMNS, HEROES));
    assert.deepEqual(heads, ["Name", "ID", "Speed", "Crit", "Mana", "Worth"]);
    // plain where the number is all of it; a share stays one, and what the table says besides stays too
    assert.deepEqual(ahri, ["Ahri", "ahri", "0.65", "25%", "418", "≥ 1"]);
    // nothing for what it does not have, and no name breaks the rows
    assert.deepEqual(akali, ["Akali K.D.A", "akali", "", "", "200 Energy", "≥ 2"]);
  });
});

test("numbers are written as the visitor's programs read them", () => {
  inLanguage("de", () => {
    const [, ahri] = cellsOf(tableText("Name", COLUMNS, HEROES));
    assert.equal(ahri[2], "0,65");
  });
});

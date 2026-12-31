// The names and sentences of a patch's changes in the page's language
// (src/lib/changes/words.ts, src/extensions/changes/state/words.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import type { PatchChanges } from "../../src/extensions/changes/state/files.ts";
import { withWords } from "../../src/extensions/changes/state/words.ts";
import { historyWithWords } from "../../src/lib/changes/words.ts";

const parts = [
  {
    slot: "E",
    name: { en: "Shuriken Flip" },
    changes: [
      { what: "text", from: { en: "30%" }, to: { en: "50%" } },
      { what: "cooldown", from: [12], to: [10] },
    ],
  },
];
const sword = { id: 1036, name: { en: "Long Sword" } };

const patch: PatchChanges = {
  patch: "16.24",
  previous: "16.23",
  new: [{ kind: "skins", list: [{ id: 103085, name: { en: "Spirit Blossom Ahri" } }] }],
  numbers: [
    { kind: "champions", entries: [{ id: 166, key: "Akshan", name: { en: "Akshan" }, parts }] },
    {
      kind: "items",
      entries: [
        {
          id: 3153,
          name: { en: "Blade" },
          parts: [
            {
              changes: [
                { what: "recipe", from: null, to: [sword] },
                { what: "text", from: null, to: { en: "New" } },
              ],
            },
          ],
        },
      ],
    },
  ],
};

const words = {
  names: {
    "skins/103085": "Seelenblumen-Ahri",
    "champions/akshan/E": "Heldenschwung",
    "items/3153": "Klinge",
    "items/1036": "Langschwert",
  },
  texts: {
    "champions/akshan/E": { from: "30 %", to: "50 %" },
    "items/3153": { from: "Alt" },
  },
};
const inGerman = withWords("lol", patch, words);

test("names and abilities have their own, and what has none stays English", () => {
  const [akshan] = inGerman.numbers[0].entries;
  assert.equal(inGerman.new[0].list[0].name.own, "Seelenblumen-Ahri");
  assert.deepEqual(akshan.name, { en: "Akshan" });
  assert.deepEqual(akshan.parts[0].name, { en: "Shuriken Flip", own: "Heldenschwung" });
});

test("both sides of a sentence are in the page's language, or not there", () => {
  const [text, cooldown] = inGerman.numbers[0].entries[0].parts[0].changes;
  assert.deepEqual(text.from, { en: "30%", own: "30 %" });
  assert.deepEqual(text.to, { en: "50%", own: "50 %" });
  assert.deepEqual(cooldown.to, [10]);

  const [, sentence] = inGerman.numbers[1].entries[0].parts[0].changes;
  assert.deepEqual(sentence.from, { own: "Alt" });
  assert.equal(sentence.to, null);
});

test("what an item is made of has its name", () => {
  const [recipe] = inGerman.numbers[1].entries[0].parts[0].changes;
  assert.equal(recipe.from, null);
  assert.deepEqual(recipe.to, [{ ...sword, name: { en: "Long Sword", own: "Langschwert" } }]);
});

test("the traits and keys of TFT", () => {
  const trait = { id: 0, key: "arcanist19", name: { en: "Arcanist" } };
  const { new: fresh, numbers } = withWords(
    "tft",
    {
      patch: "19.2",
      previous: "19.1",
      new: [{ kind: "traits", list: [trait] }],
      numbers: [
        {
          kind: "champions",
          entries: [
            {
              key: "19_ahri",
              name: { en: "Ahri" },
              parts: [{ slot: "base", changes: [{ what: "traits", from: [], to: [trait] }] }],
            },
          ],
        },
      ],
    },
    { names: { "traits/arcanist19": "Arkanist" } },
  );
  const named = [{ ...trait, name: { en: "Arcanist", own: "Arkanist" } }];
  assert.deepEqual(fresh[0].list, named);
  assert.deepEqual(numbers[0].entries[0].parts[0].changes[0].to, named);
});

test("each patch of a history has its own words, and one without them is as it was", () => {
  const moments = [
    { patch: "16.24", parts },
    { patch: "11.1", parts },
  ];
  const [now, old] = historyWithWords("lol", "champions/akshan", moments, {
    "16.24": words,
  });
  assert.equal(now.parts[0].name?.own, "Heldenschwung");
  assert.deepEqual(old.parts, parts);
});

test("cards, powers and what is gone in Legends of Runeterra", () => {
  const thing = (key: string, en: string) => ({ id: 0, key, name: { en } });
  const { new: fresh, numbers } = withWords(
    "lor",
    {
      patch: "7.11.16",
      previous: "7.10.15",
      new: [
        {
          kind: "relics",
          list: [{ ...thing("Crown", "Crown"), about: { en: "Ahri" } }],
          removed: [thing("Old", "Old Relic")],
        },
      ],
      numbers: [
        {
          kind: "champions",
          entries: [
            {
              key: "Ahri",
              name: { en: "Ahri" },
              about: { en: "The Fox" },
              parts: [
                { changes: [{ what: "deck", from: [], to: [thing("01IO012", "Fox")] }] },
                { slot: "star 2", key: "P1", name: { en: "Charm" }, changes: [] },
                { key: "P2", changes: [{ what: "levelUp", from: { en: "2" }, to: { en: "3" } }] },
              ],
            },
          ],
        },
      ],
    },
    {
      names: {
        "relics/crown": "Krone",
        "relics/crown/about": "Ahri (DE)",
        "relics/old": "Altes Relikt",
        "champions/ahri/about": "Der Fuchs",
        "champions/ahri/star 2": "Bezaubern",
        "cards/01io012": "Fuchs",
      },
      texts: { "champions/ahri/P2/levelUp": { from: "Zwei", to: "Drei" } },
    },
  );
  const [relics] = fresh;
  assert.deepEqual(relics.list[0].about, { en: "Ahri", own: "Ahri (DE)" });
  assert.equal(relics.list[0].name.own, "Krone");
  assert.equal(relics.removed?.[0].name.own, "Altes Relikt");

  const [ahri] = numbers[0].entries;
  const [deck, star, power] = ahri.parts;
  assert.equal(ahri.about?.own, "Der Fuchs");
  assert.equal(star.name?.own, "Bezaubern");
  assert.deepEqual(deck.changes[0].to, [
    { ...thing("01IO012", "Fox"), name: { en: "Fox", own: "Fuchs" } },
  ]);
  assert.deepEqual(power.changes[0].from, { en: "2", own: "Zwei" });
});

test("an ability that replaced another has its own words, but forms in League share theirs", () => {
  const twice = [
    { slot: "Q", name: { en: "New" }, changes: [] },
    { slot: "Q", name: { en: "Old" }, changes: [] },
  ];
  const namesIn = (game: string) => {
    const two = { "1": { names: { "agents/jett/Q": "Neu", "agents/jett/Q#2": "Alt" } } };
    const [{ parts: named }] = historyWithWords(
      game,
      "agents/jett",
      [{ patch: "1", parts: twice }],
      two,
    );
    return named.map(({ name }) => name?.own);
  };
  assert.deepEqual(namesIn("val"), ["Neu", "Alt"]);
  assert.deepEqual(namesIn("lol"), ["Neu", "Neu"]);
});

test("the features of an arena have the names of their language", () => {
  const music = { id: 0, key: "ownMusic", name: { en: "Own music" } };
  const changes = [{ what: "features", from: [], to: [music] }];
  const entries = [{ key: "harbour", name: { en: "Harbour" }, parts: [{ changes }] }];
  const names = { "features/ownmusic": "Eigene Musik" };
  const inPatch = { ...patch, new: [], numbers: [{ kind: "arenas", entries }] };
  const [group] = withWords("tft", inPatch, { names }).numbers;

  assert.deepEqual(group.entries[0].parts[0].changes[0].to, [
    { ...music, name: { en: "Own music", own: "Eigene Musik" } },
  ]);
});

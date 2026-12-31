// The address of ?view=find: what is written is read again, and nothing strange gets in.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  type Asked,
  cleanWords,
  readAddress,
  writeAddress,
} from "../../src/extensions/find/state/address.ts";
import { findUrl, ourPicture, similarUrl } from "../../src/lib/find-url.ts";

const page = { CD: { disabledExtensions: {} as Record<string, 1> } };
Object.assign(globalThis, { window: page });

const GAMES = ["lol", "tft", "val"];
const LIKE = "lol/latest/game/assets/x (1).png";
const read = (search: string, folderGame = "lol") => readAddress(search, GAMES, folderGame);

test("what is written is read again", () => {
  const questions: Asked["question"][] = [
    { kind: "none" },
    { kind: "words", words: "50% & more=+ #1 ? “red”" },
    { kind: "words", words: "红色药水" },
    { kind: "like", like: LIKE },
  ];
  for (const question of questions) {
    for (const game of ["", ...GAMES]) {
      for (const folderGame of ["", "lol"]) {
        const asked = { question, game };
        assert.deepEqual(read(writeAddress(asked, folderGame), folderGame), asked);
      }
    }
  }
});

test("the folder's game is not in the address, all games are", () => {
  const question = { kind: "none" } as const;
  assert.equal(writeAddress({ question, game: "lol" }, "lol"), "?view=find");
  assert.equal(writeAddress({ question, game: "" }, "lol"), "?view=find&game=all");
  assert.equal(writeAddress({ question, game: "" }, ""), "?view=find");
  assert.equal(writeAddress({ question, game: "tft" }, ""), "?view=find&game=tft");
});

test("a given picture is never in the address", () => {
  assert.equal(writeAddress({ question: { kind: "given", id: 7 }, game: "" }, ""), "?view=find");
});

test("an unknown game is the folder's", () => {
  for (const game of ["", "dota", "__proto__", "constructor", "LOL", "lol/../x", "<b>"]) {
    assert.equal(read(`?game=${encodeURIComponent(game)}`).game, "lol");
  }
});

test("hostile pictures are not taken", () => {
  const hostile = [
    "https://example.com/x.png",
    "//example.com/x.png",
    "/lol/latest/x.png",
    "lol/latest/../../secret.png",
    "lol/latest/./x.png",
    "lol/latest//x.png",
    "lol/latest/.hidden/x.png",
    "lol/latest/x.png\n",
    "lol/latest/a\\b.png",
    "lol/newest/x.png",
    "lol/latest/x.bin",
    "lol/latest/x.svg",
    "lol/latest",
    "javascript:alert(1)//x.png",
    `lol/latest/${"a".repeat(2000)}.png`,
    "",
  ];
  for (const like of hostile) {
    assert.equal(ourPicture(like), "", like);
    assert.deepEqual(read(`?like=${encodeURIComponent(like)}`).question, { kind: "none" });
  }
});

test("a picture counts before the words, as only one of them is asked", () => {
  assert.deepEqual(read(`?q=cat&like=${encodeURIComponent(LIKE)}`).question, {
    kind: "like",
    like: LIKE,
  });
});

test("words are one line of at most 512 letters", () => {
  assert.equal(cleanWords("  a\u0000\tred\n\npotion  "), "a red potion");
  assert.equal(cleanWords("\n \t"), "");
  assert.equal([...cleanWords("🐱".repeat(600))].length, 512);
  assert.equal(cleanWords("a\ud800b"), "a b");
  // the address of half a letter cannot be written
  assert.doesNotThrow(() => encodeURIComponent(cleanWords(`${"x".repeat(511)}🐱`)));
});

test("a broken address is read as far as it goes", () => {
  assert.deepEqual(read("?view=find&q=%E0%A4%A").question.kind, "words");
  assert.deepEqual(read("?q=&like=&game="), { question: { kind: "none" }, game: "lol" });
});

test("links to the page", () => {
  assert.equal(findUrl("lol/latest"), "/lol/latest/?view=find");
  assert.equal(findUrl("lol/latest", " red & blue "), "/lol/latest/?view=find&q=red%20%26%20blue");
  assert.equal(
    similarUrl("/tft/latest/a%20b/x.png?v=1#f"),
    "/tft/latest/?view=find&like=tft/latest/a%20b/x.png",
  );
  assert.equal(
    similarUrl("/tft/latest/a%E0%A4%A/x.png"),
    "/tft/latest/?view=find&like=tft/latest/a%25E0%25A4%25A/x.png",
  );
  assert.equal(similarUrl("https://example.com/x.png"), "");
  assert.equal(similarUrl("/lol/latest/sound.ogg"), "");
  page.CD.disabledExtensions.find = 1;
  assert.equal(findUrl("lol/latest", "cat"), "");
  assert.equal(similarUrl("/lol/latest/x.png"), "");
  delete page.CD.disabledExtensions.find;
});

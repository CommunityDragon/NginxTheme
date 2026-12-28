// The differences between two sentences and the folders of the changed files
// (src/extensions/changes/state/).
import assert from "node:assert/strict";
import { test } from "node:test";
import { openFolder, readFiles } from "../../src/extensions/changes/state/file-tree.ts";
import { wordDiff } from "../../src/extensions/changes/state/word-diff.ts";

const marked = (before: string, after: string) =>
  wordDiff(before, after)
    .map(({ kind, text }) => ({ same: text, old: `[-${text}]`, new: `[+${text}]` })[kind])
    .join("");

test("the words that changed", () => {
  const cases: [string, string, string][] = [
    ["Deals 10 damage.", "Deals 20 damage.", "Deals [-10][+20] damage."],
    ["Deals @Total@ damage", "Deals @Total@ damage over 2 s", "Deals @Total@ damage[+ over 2 s]"],
    ["", "New", "[+New]"],
    ["攻击造成伤害", "攻击造成额外伤害", "攻击造成[+额外]伤害"],
    ["one\ntwo", "one\nthree", "one\n[-two][+three]"],
  ];
  for (const [before, after, result] of cases) {
    assert.equal(marked(before, after), result);
  }
});

const LIST = `+ game/a/one.png
~ game/a/b/c/two.json
~ game/a/b/c/three.json
- plugins/x.js
> old/four.png\tgame/a/four.png
`;

test("each kind of line", () => {
  assert.deepEqual(readFiles(LIST).slice(3), [
    { path: "plugins/x.js", fate: "removed" },
    { path: "game/a/four.png", fate: "moved", from: "old/four.png" },
  ]);
});

test("a folder has its folders with counts and its files", () => {
  const files = readFiles(LIST);
  const top = openFolder(files, "");
  assert.deepEqual(
    top.folders.map(({ name, path }) => [name, path]),
    [
      ["game/a", "game/a"],
      ["plugins", "plugins"],
    ],
  );
  assert.deepEqual(top.folders[0].counts, { added: 1, changed: 2, moved: 1, removed: 0 });
  const inside = openFolder(files, "game/a");
  assert.deepEqual(
    inside.files.map(({ path }) => path),
    ["game/a/one.png", "game/a/four.png"],
  );
  assert.deepEqual(
    inside.folders.map(({ name, path }) => [name, path]),
    [["b/c", "game/a/b/c"]],
  );
});

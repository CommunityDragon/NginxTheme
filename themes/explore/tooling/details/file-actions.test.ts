// The buttons that other extensions add for a file: which ones there are, and where they lead.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { FileAction, FolderAction } from "../../src/api/types.ts";
import { fileActions } from "../../src/extensions/details/state/file-actions.ts";
import find from "../../src/extensions/find/manifest.ts";

const view: FileAction = {
  match: "^(.+)\\.skn$",
  label: "a",
  en: "View",
  icon: "a",
  href: "?skin={1}",
  folder: true,
  preview: 300,
};
const compare: FileAction = {
  match: "\\.(?:png|skn)$",
  label: "b",
  en: "Compare",
  icon: "b",
  href: "?file={name}",
  isExtra: true,
};

function actionsIn(patch: string, prefix: string, ofFolders: FolderAction[] = []) {
  const ofFiles = [view, compare, ...find.contributes.fileActions];
  return fileActions({
    contributions: (kind: string) =>
      (kind === "folderActions" ? ofFolders : ofFiles).map((action) => ({ ...action, ext: "x" })),
    CD: { t: (_: string, english: string) => english } as never,
    route: { patch, prefix, home: "lol/latest", view: "" },
  } as never);
}

test("a picture can be compared, and leads to those like it", () => {
  const actions = actionsIn("lol/latest", "game/a b/");
  assert.equal(actions.forFile("x&y.png"), undefined);
  assert.deepEqual(
    actions.extrasForFile("x&y.png").map(({ label, href }) => [label, href]),
    [
      ["Compare", "?file=x%26y.png"],
      ["Similar pictures", "#/find?like=lol/latest/game/a%20b/x%26y.png"],
    ],
  );
});

test("a file's own button is the first that matches", () => {
  const actions = actionsIn("lol/latest", "");
  assert.equal(actions.forFile("ahri.skn")?.href, "?skin=ahri");
  assert.equal(actions.forFolder(["ahri.png"]), undefined);
});

test("a folder is what its path says before it is what its files are, and so is its preview", () => {
  const character = {
    match: "/characters/([^/]+)/",
    label: "c",
    en: "View",
    icon: "a",
    href: "?character={1}",
    preview: 200,
  };
  const files = ["ahri.skn", "ahri.png"];
  const previewIn = (prefix: string, file?: string) =>
    actionsIn("lol/latest", prefix, [character]).previewFor(file, files)?.href;
  assert.equal(previewIn("game/data/characters/ahri/"), "?character=ahri");
  assert.equal(previewIn("game/data/characters/ahri/", "ahri.skn"), "?skin=ahri");
  assert.equal(previewIn("game/data/characters/ahri/", "ahri.png"), undefined);
  assert.equal(previewIn("game/"), "?skin=ahri");
});

test("outside a patch nothing leads into one", () => {
  const labels = actionsIn("", "")
    .extrasForFile("x.png")
    .map(({ label }) => label);
  assert.deepEqual(labels, ["Compare"]);
});

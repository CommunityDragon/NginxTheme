// The buttons that other extensions add for a file: which ones there are, and where they lead.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { FileAction } from "../../src/api/types.ts";
import { fileActions } from "../../src/extensions/details/state/file-actions.ts";
import find from "../../src/extensions/find/manifest.ts";

const view: FileAction = {
  match: "^(.+)\\.skn$",
  label: "a",
  en: "View",
  icon: "a",
  href: "?skin={1}",
};
const compare: FileAction = {
  match: "\\.(?:png|skn)$",
  label: "b",
  en: "Compare",
  icon: "b",
  href: "?file={name}",
  isExtra: true,
};

function actionsIn(patch: string, prefix: string) {
  const all = [view, compare, ...find.contributes.fileActions].map((action) => ({
    ...action,
    ext: "x",
  }));
  return fileActions({
    contributions: () => all,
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
      ["Similar pictures", "/lol/latest/?view=find&like=lol/latest/game/a%20b/x%26y.png"],
    ],
  );
});

test("a file's own button is the first that matches", () => {
  const actions = actionsIn("lol/latest", "");
  assert.equal(actions.forFile("ahri.skn")?.href, "?skin=ahri");
  assert.equal(actions.forFolder(["ahri.skn"]), undefined);
});

test("outside a patch nothing leads into one", () => {
  const labels = actionsIn("", "")
    .extrasForFile("x.png")
    .map(({ label }) => label);
  assert.deepEqual(labels, ["Compare"]);
});

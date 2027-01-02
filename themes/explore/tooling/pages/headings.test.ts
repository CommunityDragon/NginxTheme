// Every view has its name in the bar of the sheet (core/tear.ts), and a title for the tab.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { TRIGGERS } from "../../src/core/ext/tables.ts";
import { VIEW_TITLES } from "../../src/core/seo-tables.ts";
import { readManifests } from "../extensions/manifests.ts";
import { routesOf } from "../extensions/routes.ts";

const src = fileURLToPath(new URL("../../src", import.meta.url));
const read = (path: string) => readFileSync(`${src}/${path}`, "utf8");

test("the page of every route has a name, in the page and in the dictionary, and a title", async () => {
  const layout = read("pages/_layout.html");
  const { tools } = JSON.parse(read("i18n/locales/en.json"));
  const views = new Set(routesOf(await readManifests(src)).map(({ view }) => view));
  for (const view of views) {
    const names = layout.match(new RegExp(`\\sdata-v${view}=`, "g")) ?? [];
    assert.equal(names.length, 1, view);
    assert.ok(view in tools, view);
    assert.ok(view in VIEW_TITLES, view);
  }
  assert.deepEqual([...views].sort(), Object.keys(VIEW_TITLES).sort());
});

test("the sheet of the pages is no trigger itself, or a press anywhere in it would be one", () => {
  const tag = /<dialog [^>]*id=tear [^>]*>/.exec(read("pages/_layout.html"))?.[0] ?? "";
  assert.ok(tag);
  const source = read("core/tear.ts");
  for (const { at } of Object.values(TRIGGERS)) {
    for (const [, name] of at.matchAll(/\[data-([a-z]+)/g)) {
      assert.ok(!tag.includes(`data-${name}`), at);
      assert.ok(!source.includes(`dataset.${name} =`), at);
    }
  }
});

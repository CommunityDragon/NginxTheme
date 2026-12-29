// Every view has its name and a line about it over the page (boot/shell.ts fills them in).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { VIEW_TITLES } from "../../src/core/seo-tables.ts";

const read = (path: string) => readFileSync(new URL(`../../src/${path}`, import.meta.url), "utf8");

test("every view has a heading and a line below it, in the page and in the dictionary", () => {
  const layout = read("pages/_layout.html");
  const { views } = JSON.parse(read("i18n/locales/en.json"));
  for (const view of Object.keys(VIEW_TITLES)) {
    const texts = layout.match(new RegExp(`\\sdata-v${view}=`, "g")) ?? [];
    assert.equal(texts.length, 2, view);
    assert.ok(view in views, view);
  }
});

// What each version of VALORANT has, and the links to the agents page.
import assert from "node:assert/strict";
import { test } from "node:test";
import "../list-library.ts";

const { agentsLocale, agentsPageUrl, hasAgents, hasPictures } = await import(
  "../../src/lib/valorant.ts"
);
const { countIn, hasKind, rolesIn } = await import("../../src/extensions/agents/state/versions.ts");

test("every version has the page, but for the one without texts", () => {
  assert.equal(hasAgents("val/latest"), true);
  assert.equal(hasAgents("val/01.07.00.0470745"), true);
  assert.equal(hasAgents("val/11.00.00.3635925"), false);
  assert.equal(hasAgents("lol/latest"), false);
  assert.equal(hasAgents("val"), false);
});

test("pictures start with 11.02", () => {
  assert.equal(hasPictures("val/11.00.00.3581174"), false);
  assert.equal(hasPictures("val/11.02.00.3708969"), true);
  assert.equal(hasPictures("val/latest"), true);
});

test("a version does not have what came later", () => {
  assert.equal(hasKind("val/02.11.00.567060", "borders"), false);
  assert.equal(hasKind("val/03.00.00.574489", "borders"), true);
  assert.equal(hasKind("val/09.11.00.3067747", "flex"), false);
  assert.equal(hasKind("val/latest", "flex"), true);
});

test("a list knows how high it will be", () => {
  const agentsIn = (version: string) => rolesIn(version).map(({ count }) => count);
  assert.deepEqual(agentsIn("val/01.07.00.0470745"), [4, 2, 3, 3]);
  assert.deepEqual(agentsIn("val/latest"), [9, 7, 7, 7]);
  assert.equal(countIn("val/01.07.00.0470745", "maps"), 5);
  assert.equal(countIn("val/latest", "shields"), 3);
});

test("an ability is on the page of its agent, a colour on that of its skin", () => {
  assert.equal(
    agentsPageUrl("val/latest", "ability", "wushu/Q"),
    "/val/latest/?view=agents&agent=wushu&ability=Q",
  );
  assert.equal(
    agentsPageUrl("val/latest", "skin", "ak_oni2"),
    "/val/latest/?view=agents&skin=ak_oni2",
  );
  assert.equal(
    agentsPageUrl("val/latest", "colour", "ak_oni2/ak_oni2_v1"),
    "/val/latest/?view=agents&skin=ak_oni2&colour=ak_oni2_v1",
  );
});

test("a language without texts reads them in English", () => {
  const { CD } = window;
  CD.lang = "nl";
  assert.equal(agentsLocale(), "en_us");
  CD.lang = "zh-CN";
  assert.equal(agentsLocale(), "zh_cn");
  CD.lang = "en";
});

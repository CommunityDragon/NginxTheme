// The links of the Chinese pages (shared/tooling/editions.ts): in the edition, and to the Chinese
// names of our other sites.
import assert from "node:assert/strict";
import { test } from "node:test";
import { linksUnder, splitEdition } from "../../../../shared/tooling/editions.ts";

test("links to a page of the site go under the base, quoted or not", () => {
  assert.equal(linksUnder("<a href=/lol/latest/>", "/cn"), "<a href=/cn/lol/latest/>");
  assert.equal(linksUnder('<a class="x" href="/tft/">', "/cn"), '<a class="x" href="/cn/tft/">');
});

test("links to our other sites get their Chinese names", () => {
  assert.equal(
    linksUnder("<a href=https://raw.communitydragon.org/latest/>", "/cn"),
    "<a href=https://raw.communitydragon.cn/latest/>",
  );
  assert.equal(
    linksUnder('<a rel=me href="https://www.communitydragon.org">', "/cn"),
    '<a rel=me href="https://www.communitydragon.cn">',
  );
  assert.equal(
    linksUnder("<a href=https://blog.communitydragon.org/post>", "/cn"),
    "<a href=https://www.communitydragon.cn/blog/post>",
  );
});

test("everything else stays: files, sites without a Chinese name, other people's sites", () => {
  const markup = [
    "<link href=/.theme/v5/shell.css>",
    "<a href=https://s.communitydragon.org/l.js>",
    "<a href=https://raw.communitydragon.org.example/>",
    "<a href=//example.com/>",
  ].join("");

  assert.equal(linksUnder(markup, "/cn"), markup);
});

test("an address under /cn is in the Chinese edition", () => {
  assert.deepEqual(splitEdition("/cn/latest/?a=1"), { edition: "cn", url: "/latest/?a=1" });
  assert.deepEqual(splitEdition("/cn?a=1"), { edition: "cn", url: "/?a=1" });
  assert.deepEqual(splitEdition("/cnx/"), { edition: "global", url: "/cnx/" });
});

import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { patchRoot, route, routeOf } from "../../src/core/route.ts";
import { hasNumbers } from "../../src/lib/numbers-url.ts";
import { fromRoute } from "../../src/lib/route-address.ts";
import { isPageView, viewLink, viewPath, viewRoot } from "../../src/lib/view-root.ts";
import { readManifests } from "./manifests.ts";
import { gamesOf, routesOf } from "./routes.ts";

const src = fileURLToPath(new URL("../../src", import.meta.url));
const manifests = await readManifests(src);
const table = { games: gamesOf(manifests), routes: routesOf(manifests) };

test("live views read exactly the same files over either page", () => {
  for (const game of ["lol", "tft", "val", "2xko", "lor"]) {
    const home = `${game}/latest`;
    assert.equal(viewRoot(home), `/${game}/`);
    for (const pathname of [`/${game}/`, `/${home}/`]) {
      const { address, entry } = fromRoute(table, { pathname, hash: "#/cdn" }) ?? {};
      assert.deepEqual(routeOf(address?.pathname ?? "", entry?.view ?? ""), {
        patch: home,
        home,
        prefix: "",
        view: "cdn",
        folder: `/${home}/`,
      });
      const segments = pathname.split("/").filter(Boolean);
      const page = { segments, gameRoot: game, view: "", pathname } as unknown as CDGlobal;
      assert.equal(patchRoot(page), `/${home}/`);
    }
  }
  Object.assign(globalThis, { window: { CD: { disabledExtensions: {} } } });
  assert.ok(hasNumbers(routeOf("/lol/latest/", "numbers").patch));
  // the page under it lists the versions, and is in none
  const page = { gameRoot: "lol", segments: ["lol"], view: "" } as unknown as CDGlobal;
  assert.equal(route(page).patch, "");
});

test("only the live version is implicit, and only for pages", () => {
  assert.equal(viewRoot("tft/18.7"), "/tft/18.7/");
  assert.equal(viewRoot("lol/pbe"), "/lol/pbe/");
  assert.equal(viewPath("/cn/tft/latest/"), "/cn/tft/");
  assert.equal(viewPath("/lol/latest/game/"), "/lol/latest/game/");
  for (const mode of ["", "grid", "list", "files", "bin", "compare", "ext"]) {
    assert.equal(isPageView(mode), false);
    const page = { gameRoot: "tft", segments: ["tft"], view: mode } as CDGlobal;
    assert.equal(route(page).patch, "");
    assert.equal(viewLink(`?view=${mode}`, "/lol/latest/"), `?view=${mode}`);
  }
  assert.equal(viewLink("?view=numbers", "/lol/latest/"), "/lol/?view=numbers");
  assert.equal(
    viewLink("../../?view=models&model=a", "/val/latest/cdragon/models/"),
    "/val/?view=models&model=a",
  );
  assert.equal(viewLink("?view=map", "/lol/latest/game/map11/"), "?view=map");
});

test("links supplied by extensions use the current edition without redirecting frames", async () => {
  const { pageUrl } = await import("../../src/lib/page-url.ts");
  for (const base of ["", "/cn"]) {
    Object.assign(globalThis, { window: { CD: { base } } });
    assert.equal(pageUrl("/lol/latest/?view=interface"), `${base}/lol/?view=interface`);
    assert.equal(pageUrl("/lol/latest/?view=sounds&bank=a"), `${base}/lol/?view=sounds&bank=a`);
    assert.equal(pageUrl("/val/latest/?view=map&embed=1"), `${base}/val/latest/?view=map&embed=1`);
    assert.equal(
      pageUrl("/lol/latest/?q=a%26b&view=inside&x=a+b#here"),
      `${base}/lol/?q=a%26b&view=inside&x=a+b#here`,
    );
    assert.equal(
      pageUrl("/lol/latest/?embed=1&view=models"),
      `${base}/lol/latest/?embed=1&view=models`,
    );
    assert.equal(pageUrl("/lol/latest/"), `${base}/lol/latest/`);
    assert.equal(
      pageUrl("/lol/latest/game/?view=compare"),
      `${base}/lol/latest/game/?view=compare`,
    );
    assert.equal(
      pageUrl("https://example.org/lol/latest/?view=cdn"),
      "https://example.org/lol/latest/?view=cdn",
    );
  }
});

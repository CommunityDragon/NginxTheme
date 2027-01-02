// The routes of the real manifests, from "#/champions/ahri" to the address of the view and back (lib/route-address.ts).
import assert from "node:assert/strict";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import type { Manifest, PageRoute } from "../../src/api/types.ts";
import {
  fromRoute,
  type RouteEntry,
  type RouteTable,
  routeLink,
  toRoute,
} from "../../src/lib/route-address.ts";
import { readManifests } from "./manifests.ts";
import { gamesOf, routesOf } from "./routes.ts";

const manifests = await readManifests(fileURLToPath(new URL("../../src", import.meta.url)));
const table: RouteTable = { games: gamesOf(manifests), routes: routesOf(manifests) };
const CHAMPIONS = "/lol/latest/plugins/rcp-be-lol-game-data/global/default/v1/champions/";

const homeOf = (game: string) => (game ? `/${game}/` : "/");
const routeOf = (address: string) => toRoute(table, new URL(address, "https://example.org"));
const open = (pathname: string, hash: string) => fromRoute(table, { pathname, hash });
const ownerOf = (pathname: string, hash: string) => open(pathname, hash)?.entry.owner;

function viewOf(pathname: string, hash: string) {
  const address = open(pathname, hash)?.address;
  return address && address.pathname + address.search + address.hash;
}

test("the page of a champion has its game mode behind it", () => {
  assert.equal(routeOf("/lol/?view=numbers&champion=ahri&mode=urf"), "#/champions/ahri?mode=urf");
  assert.equal(
    viewOf("/lol/", "#/champions/ahri?mode=urf"),
    "/lol/latest/?view=numbers&champion=ahri&mode=urf",
  );
  assert.equal(
    routeLink(table, "/lol/latest/?view=numbers&champion=ahri&mode=urf", "/"),
    "/lol/#/champions/ahri?mode=urf",
  );
});

test("a model in a skin's folder keeps the folder, the file and what plays", () => {
  const folder = "/lol/latest/game/assets/characters/ahri/skins/base/";
  const view = `${folder}?view=model&file=ahri_base.skn#skin=97&clip=Idle_In`;
  const route = "#/models/ahri?file=ahri_base.skn&skin=97&clip=Idle_In";
  assert.equal(routeOf(view), route);
  assert.equal(viewOf(folder, route), view);
  // another champion's has a folder of its own
  assert.equal(
    viewOf(folder, "#/models/jinx"),
    "/lol/latest/game/data/characters/jinx/?view=model",
  );
});

test("the map of every game says which view it is of", () => {
  for (const game of ["val", "2xko"]) {
    const view = `/${game}/latest/?view=map&map=ascent#eyes=1`;
    assert.equal(routeOf(view), "#/map/ascent?eyes=1");
    assert.equal(viewOf(`/${game}/`, "#/map/ascent?eyes=1"), view);
  }
  assert.equal(routeOf("/val/?map=ascent"), undefined);
});

test("one route is another page in each game", () => {
  assert.equal(viewOf("/lol/", "#/models"), "/lol/latest/game/data/characters/ahri/?view=model");
  assert.equal(ownerOf("/lol/", "#/models"), "model");
  for (const game of ["tft", "val", "2xko", "lor"]) {
    assert.equal(ownerOf(`/${game}/`, "#/models"), "models", game);
    assert.equal(viewOf(`/${game}/`, "#/models"), `/${game}/latest/?view=models`);
  }
  assert.equal(ownerOf("/", "#/models"), undefined);
});

test("the short links and the docs are in every game and on the home page", () => {
  for (const game of ["", ...table.games]) {
    const version = `${game || "lol"}/latest`;
    assert.equal(viewOf(homeOf(game), "#/cdn/docs"), `/${version}/?view=cdn&show=patterns`);
    assert.equal(viewOf(homeOf(game), "#/docs"), `/${version}/?view=docs`);
  }
  assert.equal(routeOf("/val/?view=cdn&agent=wushu"), "#/cdn/agent/wushu");
  assert.equal(viewOf("/val/", "#/cdn/agent/wushu"), "/val/latest/?view=cdn&agent=wushu");
  assert.equal(routeOf("/?view=docs#channels"), "#/docs?to=channels");
  assert.equal(viewOf("/", "#/docs?to=channels"), "/lol/latest/?view=docs#channels");
});

test("a route of one game means nothing in another", () => {
  for (const { path, games } of table.routes) {
    const [first] = path.split("/");
    const isHere = (game: string) =>
      table.routes.some(
        (other) =>
          other.path.split("/")[0] === first && (!other.games || other.games.includes(game)),
      );
    for (const game of ["", ...table.games]) {
      if (games && !isHere(game)) {
        assert.equal(open(homeOf(game), `#/${path}`), undefined, `${game} ${path}`);
      }
    }
  }
  assert.equal(open("/lol/", "#/agents"), undefined);
  assert.equal(routeOf("/lol/?view=agents"), undefined);
  assert.equal(open("/lol/", "#/no-such-page"), undefined);
});

test("a file's page belongs to the folder of the file", () => {
  const folder = "/lol/16.24/game/data/characters/ahri/";
  assert.equal(routeOf(`${folder}?bin=ahri.bin`), "#/bin/ahri.bin");
  assert.equal(viewOf(folder, "#/bin/ahri.bin"), `${folder}?bin=ahri.bin`);
  assert.equal(
    routeOf(`${folder}?view=compare&file=ahri.bin&with=16.23`),
    "#/compare/ahri.bin?with=16.23",
  );
  assert.equal(
    viewOf(folder, "#/compare/ahri.bin?with=16.23"),
    `${folder}?view=compare&file=ahri.bin&with=16.23`,
  );
  // and a link to it opens there
  assert.equal(routeLink(table, `${folder}?bin=ahri.bin`, "/lol/"), `${folder}#/bin/ahri.bin`);
});

test("the folder of the champions had them behind its #", () => {
  assert.equal(routeOf(`${CHAMPIONS}#103`), "#/profiles/103");
  assert.equal(routeOf(`${CHAMPIONS}#103/103009`), "#/profiles/103/103009");
  assert.equal(viewOf("/lol/", "#/profiles/103"), `${CHAMPIONS}?view=champion#103`);
  assert.equal(routeOf(CHAMPIONS), undefined);
});

test("the longer route is meant, and what a list shows goes along", () => {
  assert.equal(routeOf("/tft/?view=tftset&show=shop&champion=ahri"), "#/shop?champion=ahri");
  assert.equal(
    viewOf("/tft/", "#/shop?champion=ahri"),
    "/tft/latest/?view=tftset&show=shop&champion=ahri",
  );
  assert.equal(routeOf("/lol/12.4/?view=tftset&show=shop"), "#/tft/shop");

  assert.equal(routeOf("/lol/?view=sounds&show=others"), "#/sounds/others");
  assert.equal(viewOf("/lol/", "#/sounds/others"), "/lol/latest/?view=sounds&show=others");
  assert.equal(routeOf("/lol/?view=sounds&show=others&bank=music"), "#/sounds/others/music");

  assert.equal(
    routeOf("/lol/?view=changes&texts=items&fate=changed"),
    "#/changes/texts/items?fate=changed",
  );
  assert.equal(viewOf("/lol/", "#/changes/texts"), "/lol/latest/?view=changes&texts=all");
});

test("a folder, a way to show it and a view in a frame have no route", () => {
  for (const address of [
    "/lol/latest/game/",
    "/lol/latest/game/?view=grid",
    "/lol/latest/game/?view=files",
    "/val/latest/?view=map&map=ascent&embed=1",
  ]) {
    assert.equal(routeOf(address), undefined, address);
  }
});

/** the route of what its view's address says */
function thereAndBack(entry: RouteEntry, game: string, rest: string) {
  const hash = `#/${entry.path}${rest}`;
  const found = open(homeOf(game), hash);
  const { owner, view, path } = found?.entry ?? {};
  assert.deepEqual([owner, view, path], [entry.owner, entry.view, entry.path], `${game} ${hash}`);
  return found && routeOf(found.address.pathname + found.address.search + found.address.hash);
}

const inEachGame = (check: (entry: RouteEntry, game: string) => void) => {
  for (const entry of table.routes) {
    for (const game of entry.games ?? ["", ...table.games]) {
      check(entry, game);
    }
  }
};

test("every route comes back as it was", () => {
  inEachGame((entry, game) => {
    const { path, first, view, thing, here } = entry;
    // the page of a file, which is its whole address, is none without one
    if (!(here && view === thing)) {
      const isFirst = first ? `/${first}` : "";
      assert.equal(thereAndBack(entry, game, ""), `#/${path}${isFirst}`);
      assert.equal(thereAndBack(entry, game, "?q=a%26b"), `#/${path}${isFirst}?q=a%26b`);
    }
    for (const word of entry.hash ?? []) {
      const rest = `${first ? `/${first}` : ""}?${word}=1,2`;
      assert.equal(thereAndBack(entry, game, rest), `#/${path}${rest}`);
    }
  });
});

test("every name of a thing comes back as it was", () => {
  const names = ["ahri", "Kai'Sa & K.O. #1", "100% + more?", "阿狸", "é:1,2"];
  inEachGame((entry, game) => {
    const { path, thing, kinds, folder } = entry;
    if (!thing && !kinds && !folder?.includes("{thing}")) {
      return;
    }
    const kind = kinds ? "agent/" : "";
    for (const name of names) {
      const written = encodeURIComponent(name).replaceAll("%2C", ",").replaceAll("%3A", ":");
      const rest = `/${kind}${written}`;
      assert.equal(thereAndBack(entry, game, rest), `#/${path}${rest}`);
      assert.equal(open(homeOf(game), `#/${path}${rest}`)?.thing, kind + name);
    }
  });
});

test("two pages of a game can't have the same address", () => {
  const page = (route: PageRoute): Manifest => ({
    name: "A",
    description: "",
    contributes: { routes: [route] },
  });
  const games = [...manifests].filter(([, { contributes }]) => contributes?.game);
  const routes = (one: PageRoute, other: PageRoute) =>
    routesOf(new Map([...games, ["one", page(one)], ["other", page(other)]]));

  assert.throws(
    () => routes({ path: "a", games: ["lol", "val"] }, { path: "a", games: ["val"] }),
    /other: routes: \/val\/#\/a is a page of one/,
  );
  // one of every game is one of this game too
  assert.throws(() => routes({ path: "a" }, { path: "a", games: ["lor"] }), /is a page of one/);
  assert.throws(() => routes({ path: "a" }, { path: "b", games: ["chess"] }), /no game chess/);
  assert.equal(routes({ path: "a", games: ["lol"] }, { path: "a", games: ["val"] }).length, 2);
});

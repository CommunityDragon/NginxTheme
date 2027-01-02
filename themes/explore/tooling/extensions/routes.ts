// Every extension's pages, contributes.routes, as the one table the site's router reads (virtual:cd-routes,
// src/core/router.ts and src/lib/route-address.ts).
import type { RouteEntry, RouteTable } from "../../src/lib/route-address.ts";
import type { Manifests } from "./manifests.ts";

/** in the order of the extensions; throws when two pages of a game have the same address */
export function routesOf(manifests: Manifests): RouteEntry[] {
  const routes = [...manifests].flatMap(([owner, { contributes }]) =>
    (contributes?.routes ?? []).map((route): RouteEntry => ({ view: owner, ...route, owner })),
  );
  const games = gamesOf(manifests);
  const taken = new Map<string, string>();
  for (const { path, games: some = [...games, ""], owner } of routes) {
    for (const game of some) {
      if (game && !games.includes(game)) {
        throw new Error(`${owner}: routes ${path}: no game ${game}`);
      }
      const place = `/${game && `${game}/`}#/${path}`;
      const other = taken.get(place);
      if (other) {
        throw new Error(`${owner}: routes: ${place} is a page of ${other}`);
      }
      taken.set(place, owner);
    }
  }
  return routes;
}

const gamesOf = (manifests: Manifests) =>
  [...manifests].filter(([, { contributes }]) => contributes?.game).map(([id]) => id);

/** what src/lib/route-address.ts translates with */
export const routeTable = (manifests: Manifests): RouteTable => ({
  games: gamesOf(manifests),
  routes: routesOf(manifests),
});

/** virtual:cd-routes */
export const routesModule = (manifests: Manifests) =>
  `export default ${JSON.stringify(routeTable(manifests))};`;

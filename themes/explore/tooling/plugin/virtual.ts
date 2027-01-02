// The virtual modules (virtual:cd-extensions, virtual:cd-games-*, virtual:cd-en) and the per-locale
// view words, built from the manifests, games and dictionaries.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { landModule, namesModule, verModule } from "../extensions/game-modules";
import { GAME_IDS } from "../extensions/games";
import { libraryModule } from "../extensions/library";
import { extensionsModule } from "../extensions/manifests";
import { routesModule } from "../extensions/routes";
import { SOURCE_DIR, type State, type Watch, watchGames, watchManifests } from "./common";
import { locale, WORDS } from "./i18n";

/** English, the strings lazily loaded code falls back to (core/i18n.ts) */
export const EN_ID = "virtual:cd-en";
/** the built-in extensions, compiled, each with a loader for its code (core/ext/registry.ts) */
const EXTENSIONS_ID = "virtual:cd-extensions";
/** what there is to see of each game (src/lib/library.ts) */
const LIBRARY_ID = "virtual:cd-library";
/** the address of each of their pages (src/core/router.ts) */
const ROUTES_ID = "virtual:cd-routes";
/** every virtual module id the plugin resolves */
export const VIRTUAL = new Set([
  EN_ID,
  EXTENSIONS_ID,
  LIBRARY_ID,
  ROUTES_ID,
  ...Object.values(GAME_IDS),
]);
const EN_JSON = join(SOURCE_DIR, "i18n/locales/en.json");

/** the module for a resolved id (\0 + one of VIRTUAL), the trimmed words file for
 *  `<locale>.json?words` (its namespaces are WORDS), or null */
export function loadVirtual(ctx: Watch, state: State, id: string) {
  // a locale's view words: only the WORDS namespaces (JSON; Vite's json plugin makes the module)
  if (id.endsWith(".json?words")) {
    const file = id.slice(0, -6);
    ctx.addWatchFile(file);
    const dictionary = JSON.parse(readFileSync(file, "utf8"));
    return JSON.stringify(
      Object.fromEntries(
        WORDS.filter((name) => name in dictionary).map((name) => [name, dictionary[name]]),
      ),
    );
  }
  if (id === `\0${EXTENSIONS_ID}`) {
    watchManifests(ctx, state);
    ctx.addWatchFile(EN_JSON);
    return extensionsModule(SOURCE_DIR, state.manifests);
  }
  if (id === `\0${LIBRARY_ID}`) {
    watchManifests(ctx, state);
    return libraryModule(state.manifests);
  }
  if (id === `\0${ROUTES_ID}`) {
    watchManifests(ctx, state);
    return routesModule(state.manifests);
  }
  if (id === `\0${GAME_IDS.names}`) {
    watchGames(ctx, state);
    return namesModule(state.games);
  }
  if (id === `\0${GAME_IDS.ver}`) {
    watchManifests(ctx, state);
    return verModule(state.games);
  }
  if (id === `\0${GAME_IDS.land}`) {
    watchGames(ctx, state);
    return landModule(state.games);
  }
  if (id !== `\0${EN_ID}`) {
    return null;
  }
  ctx.addWatchFile(EN_JSON);
  watchGames(ctx, state);
  // palette.* (src/extensions/search) and seo.* (src/core/seo.ts) carry their English inline (CD.t)
  const english = Object.fromEntries(
    Object.entries(locale("en", state)).filter(([key]) => !/^(palette|seo)\./.test(key)),
  );
  return `export default ${JSON.stringify(english)}`;
}

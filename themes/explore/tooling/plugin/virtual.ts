// The virtual modules (virtual:cd-ext-*, virtual:cd-games-*, virtual:cd-en) and the per-locale view
// words, built from the manifests and dictionaries.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { landModule, seoModule, verModule, viewsModule } from "../extensions/game-modules";
import { GAME_IDS } from "../extensions/games";
import {
  coreModule,
  EXT_IDS,
  extensionsDir,
  infoModule,
  metaModule,
} from "../extensions/manifests";
import { SOURCE_DIR, type State, type Watch, watchGames, watchManifests } from "./common";
import { locale, WORDS } from "./i18n";

/** English, the strings lazily loaded code falls back to (core/i18n.ts) */
export const EN_ID = "virtual:cd-en";
/** every virtual module id the plugin resolves */
export const VIRTUAL = new Set([EN_ID, ...Object.values(EXT_IDS), ...Object.values(GAME_IDS)]);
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
  if (id === `\0${EXT_IDS.core}`) {
    watchGames(ctx, state);
    ctx.addWatchFile(EN_JSON);
    const english = locale("en", state.games);
    const loadFailMessages: Record<string, string> = {};
    for (const extensionId of state.manifests.keys())
      if (english[`${extensionId}.loadFail`])
        loadFailMessages[extensionId] = english[`${extensionId}.loadFail`];
    return coreModule(state.manifests, extensionsDir(SOURCE_DIR), loadFailMessages);
  }
  if (id === `\0${EXT_IDS.meta}`) {
    watchManifests(ctx, state);
    return metaModule(state.manifests);
  }
  if (id === `\0${EXT_IDS.info}`) {
    watchManifests(ctx, state);
    return infoModule(state.manifests);
  }
  if (id === `\0${GAME_IDS.seo}`) {
    watchGames(ctx, state);
    return seoModule(state.games);
  }
  if (id === `\0${GAME_IDS.ver}`) {
    watchManifests(ctx, state);
    return verModule(state.games);
  }
  if (id === `\0${GAME_IDS.land}`) {
    watchGames(ctx, state);
    return landModule(state.games);
  }
  if (id === `\0${GAME_IDS.views}`) {
    watchManifests(ctx, state);
    return viewsModule(state.games);
  }
  if (id !== `\0${EN_ID}`) return null;
  ctx.addWatchFile(EN_JSON);
  watchGames(ctx, state);
  // palette.* (src/extensions/search) and seo.* (src/core/seo.ts) carry their English inline (CD.t)
  const english = Object.fromEntries(
    Object.entries(locale("en", state.games)).filter(([key]) => !/^(palette|seo)\./.test(key)),
  );
  return `export default ${JSON.stringify(english)}`;
}

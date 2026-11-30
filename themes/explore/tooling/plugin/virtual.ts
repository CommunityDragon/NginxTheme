// The virtual modules (virtual:cd-ext-*, virtual:cd-games-*, virtual:cd-en) and the per-locale view
// words, built from the manifests and dictionaries.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { landModule, seoModule, verModule, viewsModule } from "../extensions/game-modules";
import { GAME_IDS } from "../extensions/games";
import { coreModule, EXT_IDS, extDir, infoModule, metaModule } from "../extensions/manifests";
import { SRC, type State, type Watch, watchGames, watchManifests } from "./common";
import { locale, WORDS } from "./i18n";

export const EN_ID = "virtual:cd-en";
export const VIRTUAL = new Set([EN_ID, ...Object.values(EXT_IDS), ...Object.values(GAME_IDS)]);
const EN_JSON = join(SRC, "i18n/locales/en.json");

/** the module for a resolved id (\0 + one of VIRTUAL), the trimmed words file for `<locale>.json?words`
 *  (its namespaces are WORDS), or null */
export function loadVirtual(ctx: Watch, st: State, id: string) {
  // a locale's view words: only the WORDS namespaces (JSON; Vite's json plugin makes the module)
  if (id.endsWith(".json?words")) {
    const file = id.slice(0, -6);
    ctx.addWatchFile(file);
    const o = JSON.parse(readFileSync(file, "utf8"));
    return JSON.stringify(Object.fromEntries(WORDS.filter((k) => k in o).map((k) => [k, o[k]])));
  }
  if (id === `\0${EXT_IDS.core}`) {
    watchGames(ctx, st);
    ctx.addWatchFile(EN_JSON);
    const en = locale("en", st.gs);
    const fail: Record<string, string> = {};
    for (const x of st.ms.keys()) if (en[`${x}.loadFail`]) fail[x] = en[`${x}.loadFail`];
    return coreModule(st.ms, extDir(SRC), fail);
  }
  if (id === `\0${EXT_IDS.meta}`) {
    watchManifests(ctx, st);
    return metaModule(st.ms);
  }
  if (id === `\0${EXT_IDS.info}`) {
    watchManifests(ctx, st);
    return infoModule(st.ms);
  }
  if (id === `\0${GAME_IDS.seo}`) {
    watchGames(ctx, st);
    return seoModule(st.gs);
  }
  if (id === `\0${GAME_IDS.ver}`) {
    watchManifests(ctx, st);
    return verModule(st.gs);
  }
  if (id === `\0${GAME_IDS.land}`) {
    watchGames(ctx, st);
    return landModule(st.gs);
  }
  if (id === `\0${GAME_IDS.views}`) {
    watchManifests(ctx, st);
    return viewsModule(st.gs);
  }
  if (id !== `\0${EN_ID}`) return null;
  ctx.addWatchFile(EN_JSON);
  watchGames(ctx, st);
  // palette.* (src/extensions/search) and seo.* (src/core/seo.ts) carry their English inline (CD.t)
  const en = Object.fromEntries(
    Object.entries(locale("en", st.gs)).filter(([k]) => !/^(palette|seo)\./.test(k)),
  );
  return `export default ${JSON.stringify(en)}`;
}

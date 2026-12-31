// What a game mode of League is called. A page knows most of them by name, in every language. One that came later has
// its name in the game's files, and those are only asked for when somebody sees such a mode.
import { signal } from "@preact/signals";
import type { Translate } from "./dict.ts";
import { inIdleTime } from "./idle.ts";
import { riotLocale } from "./localized.ts";
import { askService } from "./service.ts";
import { TEST_SERVER } from "./versions.ts";
import { type GameWord, ownText, spelledOut } from "./words.ts";

/** by their codes in small letters, empty until they are there */
const names = signal<ReadonlyMap<string, string>>(new Map());
let isAsked = false;

/** the shortest file that has the names of all modes */
function fileWithNames() {
  const isTest = location.pathname.split("/").includes(TEST_SERVER);
  const folder = isTest ? TEST_SERVER : "latest";
  return `/lol/${folder}/cdragon/light-lists/items/${riotLocale() || "en_us"}.json`;
}

async function loadNames() {
  try {
    const { words } = await askService<{ words: GameWord[] }>(fileWithNames());
    const modes = words.filter(({ kind, name }) => kind === "mode" && name);
    names.value = new Map(modes.map(({ id, name }) => [id.toLowerCase(), name]));
  } catch {
    // the makers' own word stays
  }
}

/** "Arena" of "CHERRY" or "cherry": the page's own word, the name in the files as soon as it is there, or until then
 *  the makers' word */
export function modeName(t: Translate, mode: string) {
  const code = mode.toLowerCase();
  const own = ownText(t, `mode_${code}`);
  if (own) {
    return own;
  }
  if (!isAsked) {
    isAsked = true;
    inIdleTime(loadNames);
  }
  return names.value.get(code) ?? spelledOut(mode);
}

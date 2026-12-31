// Names and texts in the page's language, as far as the server has them: English and Chinese.
import type { Translate } from "../dict.ts";
import { modeName as nameOfMode } from "../mode-names.ts";
import { wordFor } from "../words.ts";
import type { Text } from "./files.ts";

const isChinese = window.CD.lang.startsWith("zh");

/** the text in the page's language, English where there is no other */
export const nameOf = (text?: Text) =>
  text?.own || (isChinese && text?.zh) || text?.en || text?.zh || "";

/** its lang attribute when it is not the page's language */
export const nameLang = (text?: Text) => {
  if (text?.own) {
    return undefined;
  }
  const lang = (isChinese && text?.zh) || !text?.en ? "zh-CN" : "en";
  return window.CD.lang.startsWith(lang.slice(0, 2)) ? undefined : lang;
};

/** a rarity: the files' word in the page's language, else the page's own for the English one */
export const rarityName = (rarity: Text, t: Translate) =>
  nameLang(rarity)
    ? wordFor(t, "rarity", (rarity.en ?? "").toLowerCase(), nameOf(rarity))
    : nameOf(rarity);

/** "Patch 16.24", or that it is the next one */
export const patchName = (patch: string, t: Translate) =>
  patch === "pbe" ? t("nextPatch") : t("patch", { patch });

/** a mode's name; some modes are only a hash */
export const modeName = (mode: string, t: Translate) =>
  mode.startsWith("{") ? t("unnamed") : nameOfMode(t, mode);

/** what of a folder's name the game itself writes: VALORANT's 9.10 is in 09.10.00.2953141 */
const WRITTEN: Record<string, RegExp> = { val: /^0?(\d+\.\d+)/ };

/** "13.11" of 13.11.00.6022148, and "11.00 (3635925)" when `all` has another build of it */
export function versionName(game: string, version: string, all: string[] = []) {
  const short = (one: string) => WRITTEN[game]?.exec(one)?.[1] ?? one;
  const name = short(version);
  const hasTwin = all.some((other) => other !== version && short(other) === name);
  return hasTwin ? `${name} (${version.split(".").at(-1)})` : name;
}

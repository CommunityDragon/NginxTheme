// Names and texts in the page's language, as far as the server has them: English and Chinese.
import type { Translate } from "../../../lib/dict";
import { spelledOut, wordFor } from "../../../lib/words.ts";
import type { Text } from "./files";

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

const DAY_OF_BUILD = /^(\d{4}-\d\d-\d\d)(?:-(\d+))?$/;

/** "18 December" of 2026-12-18, "18 December (2)" of 2026-12-18-2 */
export function buildDay(build: string) {
  const [, day, turn] = DAY_OF_BUILD.exec(build) ?? [];
  if (!day) {
    return build;
  }
  const format = new Intl.DateTimeFormat(window.CD.lang, {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return format.format(new Date(day)) + (turn ? ` (${turn})` : "");
}

/** "Build of 18 December" */
export const buildName = (build: string, t: Translate) => t("build", { date: buildDay(build) });

/** a mode's name, or Riot's code as a word for one nobody named yet; some are only a hash */
export const modeName = (mode: string, t: Translate) =>
  wordFor(t, "mode", mode.toLowerCase(), mode.startsWith("{") ? t("unnamed") : spelledOut(mode));

/** modes have copies of items under their id with a prefix: 3153 is 223153 in Arena */
const ITEM_COPIES: Record<string, string> = {
  22: "cherry",
  44: "cherry",
  32: "aram",
  77: "jade",
};

const COPY_ID = /^(\d\d)\d{4}$/;

/** the mode an item is a copy for */
export const modeOfItem = (id: number) => ITEM_COPIES[COPY_ID.exec(String(id))?.[1] ?? ""];

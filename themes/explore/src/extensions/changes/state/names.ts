// Names and texts in the page's language, as far as the server has them: English and Chinese.
import type { Translate } from "../../../lib/dict";
import type { Text } from "./files";

const isChinese = window.CD.lang.startsWith("zh");

/** the text in the page's language, English where there is no other */
export const nameOf = (text?: Text) => (isChinese && text?.zh) || text?.en || text?.zh || "";

/** its lang attribute when it is not the page's language */
export const nameLang = (text?: Text) => {
  const lang = (isChinese && text?.zh) || !text?.en ? "zh-CN" : "en";
  return window.CD.lang.startsWith(lang.slice(0, 2)) ? undefined : lang;
};

/** "Patch 16.24", or that it is the next one */
export const patchName = (patch: string, t: Translate) =>
  patch === "pbe" ? t("nextPatch") : t("patch", { patch });

/** a mode's name, or Riot's code for one nobody named yet */
export function modeName(mode: string, t: Translate) {
  const key = `mode_${mode.toLowerCase()}`;
  const name = t(key);
  return name === key ? mode : name;
}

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

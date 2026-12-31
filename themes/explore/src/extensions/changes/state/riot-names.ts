// What Riot calls a number, for the page: its English name spelled out, and in Chinese where that has the words
// (chinese.ts). Only a Chinese page loads those.
import { spelledOut } from "../../../lib/words.ts";

let inChinese: ((name: string) => string | undefined) | undefined;

/** before the first number is drawn; the English names are better than none */
export async function loadRiotNames(lang = window.CD.lang) {
  if (lang.startsWith("zh")) {
    const chinese = await import("./chinese.ts").catch(() => undefined);
    inChinese = chinese?.nameInChinese;
  }
}

/** "BaseDamage" is "Base damage", or "基础伤害" */
export const numberName = (name: string) => inChinese?.(name) ?? spelledOut(name);

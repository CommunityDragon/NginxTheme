// What the page calls a card, a build of the test server and a copy of an item. The names of what changed are in
// lib/changes/names.ts.
import type { Entry } from "../../../lib/changes/files.ts";
import { nameOf } from "../../../lib/changes/names.ts";
import type { Translate } from "../../../lib/dict";
import { spelledOut } from "../../../lib/words.ts";

/** what a card is called; Riot's name in the files is better than none: monsters have no other */
export const entryName = ({ name, key = "" }: Pick<Entry, "name" | "key">) =>
  nameOf(name) || spelledOut(key);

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

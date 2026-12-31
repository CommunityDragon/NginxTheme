// Everything of a patch that players collect, each file loaded when something needs it.
import type { Translate } from "../../../lib/dict.ts";
import { createFileLibrary, type FileLibrary, lookupKey } from "../../../lib/file-library.ts";
import { skinsLocale } from "../../../lib/skins.ts";
import { isEnglishIn } from "../../../lib/text-language.ts";
import { wordFor } from "../../../lib/words.ts";
import { KINDS, type Kind } from "./address.ts";
import type { Banner, Line, Listed, ListedSkin, Lists, Trophy, Whole } from "./files.ts";

export type Library = FileLibrary<Lists, Whole>;

/** the lists as signals, empty until they are there */
export const createLibrary = (version: string, t: Translate, ended: AbortSignal): Library =>
  createFileLibrary<Lists, Whole>(version, KINDS, skinsLocale(), ended, {
    prepare(kind, things) {
      for (const thing of things) {
        prepare(t, { kind, thing } as Listed);
      }
      return things;
    },
    light: { skins: { word: "skin" } },
  });

const asTexts = (ids: string[]) => ids.map(String);

/** the numbers become texts, and what the makers gave no name gets one */
export function prepare(t: Translate, { kind, thing }: Listed) {
  thing.id = String(thing.id);
  if (kind === "skins") {
    prepareSkin(thing);
  } else if (kind === "lines") {
    thing.skins = asTexts(thing.skins);
  } else if (kind === "banners" || kind === "trophies") {
    thing.name ||= prizeName(t, thing);
  }
  thing.name ||= `${t(`one_${kind}`)} ${thing.id}`;
}

function prepareSkin(skin: ListedSkin) {
  skin.lines = asTexts(skin.lines);
  for (const part of [...skin.chromas, ...skin.tiers]) {
    part.id = String(part.id);
  }
}

/** the prizes of Clash are known by their place, and the banners of the ranks by the rank */
function prizeName(t: Translate, thing: Banner | Trophy) {
  if ("rank" in thing && thing.rank) {
    return wordFor(t, "rank", thing.rank);
  }
  const { theme, level } = thing;
  const teams = "teams" in thing && thing.teams ? t("teams", { n: thing.teams }) : "";
  return [theme, teams, level ? t("level", { n: level }) : ""].filter(Boolean).join(" · ");
}

/** the thing of a kind with an id */
export const thingOf = <K extends Kind>(
  library: Pick<Library, "byId">,
  kind: K,
  id: string,
): Lists[K][number] | undefined => library.byId[kind].value.get(lookupKey(id));

/** a text's lang attribute, undefined for the page's language: what is not translated yet is in English */
export const langOf = (library: Pick<Library, "lang">, text: string) =>
  isEnglishIn(library.lang.value ?? window.CD.lang, text) ? "en" : library.lang.value;

/** the skins of a line that the patch has */
export const skinsIn = (library: Pick<Library, "byId">, { skins }: Line): ListedSkin[] =>
  skins.flatMap((id) => thingOf(library, "skins", id) ?? []);

/** the skin that a chroma or a form with this number is of */
export const skinWith = (library: Pick<Library, "lists">, id: string) =>
  library.lists.skins.value.find(({ chromas, tiers }) =>
    [...chromas, ...tiers].some((part) => part.id === id),
  );

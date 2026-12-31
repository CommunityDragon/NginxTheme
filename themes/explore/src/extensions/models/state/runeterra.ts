// Legends of Runeterra: its guardians, which move, and its boards, which are seen from the front as in a match.
// The files of the version have their names and pictures in the game's languages, by the ids of the models.
import { localNames } from "../../../lib/character/clip-names.ts";
import { wordsOf } from "../../../lib/character/clips.ts";
import type { Translate } from "../../../lib/dict.ts";
import { createFileLibrary, lookupKey } from "../../../lib/file-library.ts";
import {
  cardsLocale,
  cardsPageUrl,
  dayText,
  hasCards,
  LARGE_PICTURE,
  newestFirst,
  readable,
  WIDE_TILE,
} from "../../../lib/runeterra.ts";
import { isEnglishIn } from "../../../lib/text-language.ts";
import { fileUrl } from "../../../lib/version-pictures.ts";
import { inOrder, wordFor } from "../../../lib/words.ts";
import { clipListOf, clipOf } from "./clips.ts";
import type { ListedAnimation, ListedModel, Unit } from "./files.ts";
import type { Contents, Game, Names, UnitLink } from "./games.ts";
import { partsOf } from "./names.ts";

/** what the finished files say about a guardian or a board, as far as this needs it */
export interface Collectible {
  id: string;
  /** one guardian that never came out has none */
  name: string | null;
  collection: string | null;
  rarity: string | null;
  released: string | null;
  isCollectible: boolean;
  picture: string | null;
  portrait?: string | null;
  background: string | null;
  pictures: string[];
}

interface Word {
  id: string;
  name: string;
  kind: string;
}

interface Files {
  guardians: Collectible[];
  boards: Collectible[];
  words: Word[];
}

/** what the game says about its things, as far as its files could be loaded */
export interface RuneterraNames {
  version: string;
  /** guardians and boards */
  things: Collectible[];
  /** the game's word for how rare something is */
  rarityOf: (id: string) => string;
  /** the language of the texts */
  lang: string;
}

export const runeterraGame: Game = {
  lists: [
    { id: "guardians", tile: WIDE_TILE, count: 85 },
    { id: "boards", tile: WIDE_TILE, count: 54, isStill: true, hasNoPlayer: true },
  ],
  hasSurfaces: true,
  hasNoContours: true,
  openNames,
  linksOf,
  clipsOf,
  poseOf,
};

/** a board lies flat before the players and has nothing on its back; a guardian is looked at as all are */
function poseOf({ kind }: ListedModel) {
  return kind === "board"
    ? { start: { turn: 0, tilt: 0, isFlat: true }, isHanging: true }
    : undefined;
}

function openNames(version: string, ended: AbortSignal, t: Translate): Names {
  const kinds = ["guardians", "boards", "words"] as const;
  const files = createFileLibrary<Files>(version, [...kinds], cardsLocale(), ended);
  const { versionName, locale, lang, lists } = files;
  return {
    versionName,
    locale,
    lang,
    async load() {
      await Promise.all(kinds.map((kind) => files.want(kind).catch(() => undefined)));
      const language = lang.value ?? window.CD.lang;
      const rarities = lists.words.value.filter(({ kind }) => kind === "rarities");
      const names: RuneterraNames = {
        version,
        things: [...lists.guardians.value, ...lists.boards.value],
        // the game's files leave this one out
        rarityOf: (rarity) =>
          rarity === "legendary"
            ? t("rarity_legendary")
            : readable(rarities.find(({ id }) => id === rarity)?.name || rarity, language),
        lang: language,
      };
      return (models) => contentsOf(models, names);
    },
  };
}

/** two guardians that the game never got, with no name in its files: their parts fly out of the picture, or lie
 *  in one streak on the ground */
const BROKEN = new Set(["guardian_veigar", "guardian_darkstarmega"]);

/** a unit for every model, and the headings of the lists: what no player can get is under the last */
export function contentsOf(models: ListedModel[], names: RuneterraNames): Contents {
  const { version, things, rarityOf, lang } = names;
  const byId = new Map(things.map((thing) => [lookupKey(thing.id), thing]));
  const timesNamed = new Map<string | null, number>();
  for (const { name } of things) {
    timesNamed.set(name, (timesNamed.get(name) ?? 0) + 1);
  }

  const units = models
    .filter(({ key, file }) => file && !BROKEN.has(key))
    .map((model): Unit => {
      const kind = model.kind === "board" ? "board" : "guardian";
      const list = `${kind}s`;
      const thing = byId.get(lookupKey(model.id ?? ""));
      const isOwned = thing?.isCollectible ?? false;
      // five boards of the labs have one name, and others none that is meant to be read
      const gameName = thing?.name ?? null;
      const hasName = (isOwned || timesNamed.get(gameName) === 1) && isWords(gameName);
      const name = hasName ? gameName : makersName(model);
      const picture = thing && LARGE_PICTURE[kind](thing);

      return {
        id: model.key,
        name,
        lang: !hasName || isEnglishIn(lang, name) ? "en" : langOfPage(lang),
        list,
        group: isOwned ? list : "unowned",
        place: thing ? newestFirst(thing) : Number.POSITIVE_INFINITY,
        about: thing ? aboutOf(thing, hasName ? null : gameName, rarityOf) : "",
        aboutLang: lang,
        words: thing?.collection ?? "",
        cost: undefined,
        picture: picture ? fileUrl(version, picture) : "",
        forms: [{ model, name: "", keys: [model.key] }],
        page: thing?.id,
      };
    });
  return { units, headings: ["guardians", "boards", "unowned"].map((id) => ({ id })) };
}

/** the lang attribute for a text in this language, none for the page's own */
const langOfPage = (lang: string) => (lang === window.CD.lang ? undefined : lang);

/** "Labs_JungleA_Playmat" is not */
const isWords = (name: string | null): name is string => Boolean(name) && !name?.includes("_");

/** the line under the name, the same as on the page of all that players collect */
function aboutOf(
  { rarity, released }: Collectible,
  gameName: string | null,
  rarityOf: RuneterraNames["rarityOf"],
) {
  const own = isWords(gameName) ? gameName : "";
  return [own, rarity && rarityOf(rarity), released && dayText(released)]
    .filter(Boolean)
    .join(" · ");
}

/** what all of them are, which says nothing about one */
const KIND_WORDS = /^(?:pet|playmat)$/i;

/** the makers' name as words: ".../Prefabs/HeimerLabA_SpiritBlossom_Playmat.prefab" */
function makersName({ key, mesh }: ListedModel) {
  const file =
    mesh
      ?.split("/")
      .at(-1)
      ?.replace(/\.\w+$/, "") ?? key;
  const words = partsOf(file).filter((word) => !KIND_WORDS.test(word));
  return words.join(" ") || key;
}

function linksOf(version: string, { page }: Unit, { model }: { model: ListedModel }): UnitLink[] {
  const kind = model.kind === "board" ? "board" : "guardian";
  return page && hasCards(version) ? [{ href: cardsPageUrl(version, kind, page), text: kind }] : [];
}

/** what a visitor wants to see first: how it stands, then what it does when a match goes well or badly, what it
 *  does with a hand on it, and how it waits. The last ones only lead from one of these to another */
const ORDER = [
  "idle",
  "intro",
  "win",
  "lose",
  "celebration",
  "alarm",
  "payoff",
  "rub",
  "click",
  "interaction_idle",
  "board_idle",
  "fidget",
  "transition",
];

/** the words of the makers' names that the names of the roles say already */
const ROLE_WORDS =
  /\b(?:default|idles?|store|pet|payoff|pay|off|taps?|rub|fidget|transitions?|alarm(?:ed)?|celeb(?:ration)?)\b/gi;

/** to turn its head towards something, the game adds a clip to another one: those say nothing on their own */
const ADDED = "headtrack";

/** what the game plays them for, in words */
function clipsOf({ animations = [] }: ListedModel, _unit: Unit, t: Translate) {
  const roles = animations.flatMap(({ role }) => (role && role !== ADDED ? [role] : []));
  const shown = inOrder(ORDER, roles).flatMap((role) => {
    const alike = animations.filter((one) => one.role === role);
    const own = ownNames(alike, role);
    const local = localNames(own);
    return alike.map(({ name }, i) => {
      const label = wordFor(t, "clip", role);
      const more = (words: string) => (alike.length > 1 ? `${label} (${words})` : label);
      return { ...clipOf(name, more(local[i])), english: more(own[i]) };
    });
  });
  return clipListOf(shown, animations.find(({ role }) => role === "idle")?.name);
}

/** what tells the animations for one thing apart, in the makers' words: "Happy", "Default to interact" */
function ownNames(alike: ListedAnimation[], role: string) {
  const all = alike.map(({ name }) => wordsOf(name.replace(/[()-]/g, " ")));
  if (role === "transition") {
    // both of its words are in both of them
    return all.map((name) => wordsOf(name.replace(/ transitions?(?: to)?/i, " to")));
  }
  return all.map((name, i) => {
    const plain = wordsOf(name.replace(ROLE_WORDS, " ").replace(/\b0(?=\d)/g, ""));
    return plain || String(i + 1);
  });
}

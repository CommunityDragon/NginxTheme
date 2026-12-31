// What the server wrote down about a thing that a patch changed (Server repo, changes/), under /changes/lol/,
// /changes/tft/ and so on: its parts with what each was and is now, and the patches that did that.
import { askService } from "../service.ts";

/** a name or a description: English always, Chinese where it differs */
export interface Text {
  en?: string;
  zh?: string;
  /** the name in the page's language, when the game has one (own-names.ts) */
  own?: string;
}

/** something an item is made of, or that is new */
export interface Thing {
  id: number;
  /** its name in the files, for all games but League, which has ids */
  key?: string;
  name: Text;
  /** below the patch's folder */
  picture?: string;
  /** whose skin it is: "Yorick" */
  champion?: string;
  rarity?: string;
  /** how many look the same, or how many new chromas the skin has */
  count?: number;
  /** of a TFT champion, in gold */
  cost?: number;
  /** the modes an augment is in: "KIWI" */
  modes?: string[];
  /** whose it is: the fighter of a taunt, the weapon of a skin */
  about?: Text;
  /** the version its picture is in, when that is another one */
  pictureOf?: string;
}

export type Value = number[] | Text | Thing[] | null;

/** one number or text; null where there was none */
export interface Change {
  /** "cooldown", "stat.armor", "value.BaseDamage", "ratio.TotalDamage.ap", "recipe", "text"; the rules of
   *  a TFT match have "odds.shop.level 8", "sells.2" for two stars and "rounds.3" for a stage */
  what: string;
  /** a game mode with numbers of its own */
  mode?: string;
  /** the stat it is multiplied with: "bonus ad" */
  by?: string;
  percent?: boolean;
  /** what several numbers are for: a TFT champion's stars, how many champions of a trait there are, or a
   *  hit on the head, the body and the legs */
  per?: "star" | "units" | "hit";
  /** those counts: 2, 4 and 6 */
  units?: number[];
  /** what the number is called, for one whose `what` does not say it well; all of a VALORANT match have one */
  name?: Text;
  /** what a number of a VALORANT match is counted in: "seconds" */
  unit?: string;
  /** the metres at which a bullet does that damage; the last ones have no end */
  distance?: [number, number | null];
  from: Value;
  to: Value;
}

/** an ability, the base stats, or all of an item */
export interface Part {
  /** base, attack, P, Q, W, E or R; TFT has base and ability, VALORANT C, Q, E, X, passive, primary and secondary,
   *  Runeterra "star 4" and "level 12", 2XKO augment */
  slot?: string;
  name?: Text;
  picture?: string;
  /** finds its name in other languages */
  key?: string;
  /** an ability, a move or a star that is new or gone */
  fate?: "added" | "removed";
  changes: Change[];
}

export interface Entry {
  id?: number;
  /** copies for other modes, with the same changes */
  ids?: number[];
  /** its name in the files: "MonkeyKing" */
  key?: string;
  name: Text;
  picture?: string;
  /** see Thing */
  modes?: string[];
  about?: Text;
  pictureOf?: string;
  parts: Part[];
}

/** the names and sentences of a patch in one language; the keys begin with the place of a thing:
 *  "items/3153", "champions/ahri/Q", "skins/103085" for a new one, "skins/prime/about" for whose it is */
export interface Words {
  names: Record<string, string>;
  /** what the changes called "text" were and are, others have their name behind the key
   *  ("cards/01io012/levelUp"); a side is not there when it is new or gone */
  texts?: Record<string, { from?: string; to?: string }>;
}

/** what one patch did to a champion, an item, an agent … */
export interface Moment {
  patch: string;
  parts: Part[];
}

/** all patches that changed a thing ("champions/ahri", "items/3153"), newest first */
export const thingHistory = (game: string, place: string, signal: AbortSignal) =>
  askService<Moment[]>(`/changes/${game}/history/${inAddress(place)}.json`, signal);

/** a champion of Runeterra can have a space in its place: "champions/lee sin" */
const inAddress = (place: string) => place.split("/").map(encodeURIComponent).join("/");

/** where the history of an entry is: "items/3153", "agents/rift" */
export const placeOf = (kind: string, { key, id }: Pick<Entry, "key" | "id">) =>
  `${kind}/${(key || String(id ?? "")).toLowerCase().replaceAll("/", "_")}`;

/** the words for a thing's history, by patch */
export const wordsOfHistory = (game: string, place: string, locale: string, signal: AbortSignal) =>
  askService<Record<string, Words>>(
    `/changes/${game}/words-of/${locale}/${inAddress(place)}`,
    signal,
  );

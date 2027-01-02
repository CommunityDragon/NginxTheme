// The 3D models of a version of a game, which a program on the server makes of the game's own files:
// cdragon/models/models.json has all of them, and each is a .glb beside it. The light list has only what tells them
// apart, and the rest about one of them comes when it is on the stage (details.ts).
import type { Translate } from "../../../lib/dict.ts";
import type { ListedIn } from "../../../lib/list-state.ts";

/** an animation of a model */
export interface ListedAnimation {
  /** the makers' name, which it has in the .glb too: "AS_EliseIonicSparkRun1" */
  name: string;
  seconds: number;
  /** what the game plays it for, for the few that every unit has: "idle" */
  role?: string;
  /** the id of the move of the fighter that it is (2XKO) */
  move?: string;
}

/** a model as the lists have it */
export interface ListedModel {
  /** "elise19" */
  key: string;
  /** what it is in the game's lists: the skin, the agent or the fighter's costume that a level, a gun or a
   *  thing is of; Teamfight Tactics has none */
  id?: string;
  /** the makers' English name, for what those lists do not have */
  name?: string;
  /** the gun that a skin is for (VALORANT) */
  weapon?: string;
  /** whose costume or thing it is (2XKO) */
  fighter?: string;
  /** the number of a little legend or an arena in the lists of League's client, when it is there */
  itemId?: number;
  /** the key of the champion that it is, or that turns into it or puts it on the board: "elise" */
  champion?: string;
  /** its .glb, beside the list; none when it could not be made */
  file?: string;
  /** what it is, in the makers' words; each game has its own */
  kind: string;
  /** where the game has it: "/Set_19/Champions/Elise/DA_Elise19". The light list has it for the games that name
   *  their models by it */
  package?: string;
  /** its mesh, "/Character_Elise_IonicSpark/SK_Elise_IonicSpark"; an arena is made of many. The same goes for it */
  mesh?: string;
  pictures?: string[];
  vertices?: number;
  /** of the .glb */
  bytes?: number;
  /** the ids of the colours that the .glb has, the one it comes in first */
  variants?: string[];
  /** arenas have none, and neither has the light list */
  animations?: ListedAnimation[];
  /** only in the light list: the key of the first model that looks the same, when that is another one */
  look?: string;
  /** and the name of the animation that the game plays while it stands about */
  idle?: string;
}

/** a colour of a model */
export interface Colour {
  /** its variant in the .glb */
  id: string;
  /** "" for the one it comes in, when the game has no name for that */
  name: string;
  lang?: string;
  /** the address of a small picture that shows it; without one the model's own colours do */
  swatch?: string;
}

/** one of the models of a unit: with one star, or in another form */
export interface Form {
  model: ListedModel;
  /** "★★" or "Spider", "" for the unit as it is */
  name: string;
  /** of the name, when it is not in the page's language */
  lang?: string;
  /** which of the levels of a skin it is, in place of a name */
  level?: number;
  /** what it can be had in, when there is more than one */
  colours?: Colour[];
  /** the keys and the numbers of all models that look so: an address may have any of them */
  keys: string[];
}

/** a thing of the game with all of its models: the three stars of a little legend, Elise and her spider, a
 *  gun at each of its levels, a fighter and what they throw */
export interface Unit {
  /** the key of its first model */
  id: string;
  name: string;
  /** of the name, when it is not in the page's language */
  lang: string | undefined;
  /** the list it is in */
  list: string;
  /** the heading it is under */
  group: string;
  /** what comes first under its heading; the names decide between those that are equal */
  place?: number;
  /** a line about it: which of two champions with one name it is, or the series of an arena */
  about: string;
  /** of that line, when it is another one than the name's */
  aboutLang?: string;
  /** what else the typed text finds it by: the collection of a guardian */
  words?: string;
  /** of what players own, in the page's words; "" for one that is nothing special */
  rarity?: string;
  /** what a champion costs */
  cost: number | undefined;
  /** the address of its picture, "" for one that has none */
  picture: string;
  /** none for a thing that another unit has among its models: its page is that one's */
  forms: Form[];
  /** its key on the game's other pages, by which those ask for its model: "elise" */
  page: string | undefined;
  /** the names of the fighter's moves by their ids, which are those of the animations (2XKO) */
  moves?: Map<string, string>;
}

/** the model of the unit that has this key, else its first */
export const formOf = ({ forms }: Unit, key: string): Form | undefined =>
  forms.find(({ keys }) => keys.includes(key)) ?? forms[0];

/** what a model is called among the others of its unit */
export const nameOf = (t: Translate, { name, level }: Form) =>
  level ? t("level", { n: level }) : name || t("defaultForm");

/** everything there is, by file */
export interface Lists {
  models: Unit[];
}

export type Listed = ListedIn<Lists>;

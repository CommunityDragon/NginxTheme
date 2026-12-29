// The 3D models of a version of Teamfight Tactics, which a program on the server makes of the game's own
// files: cdragon/models/models.json has all of them, and each is a .glb beside it.
import type { ListedIn } from "../../../lib/list-state.ts";
import type { ListName } from "./address.ts";

/** an animation of a model */
export interface ListedAnimation {
  /** the makers' name, which it has in the .glb too: "AS_EliseIonicSparkRun1" */
  name: string;
  seconds: number;
  /** what the game plays it for, for the few that every unit has */
  role?: "idle" | "run" | "attack" | "death";
}

/** a model as models.json has it */
export interface ListedModel {
  /** "elise19" */
  key: string;
  /** the number of a little legend or an arena in the lists of League's client, when it is there */
  itemId?: number;
  /** the key of the champion that it is, or that turns into it or puts it on the board: "elise" */
  champion?: string;
  /** its .glb, beside the list; none when it could not be made */
  file?: string;
  /** a `character` is what a champion puts on the board, a `tactician` a little legend */
  kind: "champion" | "character" | "minion" | "tactician" | "arena";
  /** where the game has it: "/Set_19/Champions/Elise/DA_Elise19" */
  package: string;
  /** its mesh, "/Character_Elise_IonicSpark/SK_Elise_IonicSpark"; an arena is made of many */
  mesh?: string;
  pictures?: string[];
  vertices?: number;
  /** of the .glb */
  bytes?: number;
  /** arenas have none */
  animations?: ListedAnimation[];
}

/** one of the models of a unit: with one star, or in another form */
export interface Form {
  model: ListedModel;
  /** "★★" or "Spider", "" for the unit as it is */
  name: string;
  /** the keys and the numbers of all models that look so: an address may have any of them */
  keys: string[];
}

/** a unit of the game with all of its models: the three stars of a little legend, Elise and her spider */
export interface Unit {
  /** the key of its first model */
  id: string;
  name: string;
  /** of the name, when it is not in the page's language */
  lang: string | undefined;
  list: ListName;
  /** the key of the heading it is under */
  group: string;
  /** a line about it: which of two champions with one name it is, or the series of an arena */
  about: string;
  /** what a champion costs */
  cost: number | undefined;
  /** the address of its picture, "" for one that has none */
  picture: string;
  forms: Form[];
  /** the champion's key on the page of the set, by which that page asks for its model: "elise" */
  champion: string | undefined;
}

/** everything there is, by file */
export interface Lists {
  models: Unit[];
}

export type Listed = ListedIn<Lists>;

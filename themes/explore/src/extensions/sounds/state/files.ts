// The lists of the sounds of VALORANT, 2XKO, Teamfight Tactics and Legends of Runeterra, which a program on the
// server makes of each version's files: cdragon/sounds/index.json has the names of the lists, and <id>.json their
// lines.
import { askService } from "../../../lib/service.ts";

/** what a list has, in the order of the page */
export const SOUND_KINDS = ["voice", "effects", "music"] as const;

export type SoundKind = (typeof SOUND_KINDS)[number];

/** how many lines of each kind a list has */
type Counts = Partial<Record<SoundKind, number>>;

/** a list as the index has it: whose or what its sounds are */
export interface ListedSounds extends Counts {
  /** its file's name: "wushu", "arena_hexbattle" */
  id: string;
  /** "agent", "tactician"; the lists of 2XKO have none */
  kind?: string;
  /** in English, for the few that only League's client has names for */
  name?: string;
  /** the numbers of a little legend or an arena in League's client */
  itemIds?: number[];
  /** the keys of a champion in the files of its set */
  champions?: string[];
  agent?: string;
  map?: string;
  theme?: string;
  weapon?: string;
  /** effects kept separately from this list's voices */
  effectsFile?: string;
  fighter?: string;
  /** the cards that share the list, the first one gives it its name; or the ids of a guardian's looks or of boards */
  cards?: string[];
  guardians?: string[];
  boards?: string[];
  /** those of the cards that have a voice of their own, when they are several, and the skins that have one */
  forms?: string[];
  skins?: string[];
}

/** texts by Riot's locale */
type Texts = Partial<Record<string, string>>;

export interface SoundsIndex {
  version: string;
  /** Riot's locales with voices */
  languages: string[];
  lists: ListedSounds[];
  /** what the game writes for a command that is said: "need-healing" */
  commands?: Record<string, Texts>;
}

/** a recording: a file of its own, or a place in a zip file */
export interface Recording {
  /** below the version's folder; without it the line has the file */
  file?: string;
  start?: number;
  size?: number;
  seconds?: number;
  type?: string;
}

/** the other one that a line is about, and in a conversation who speaks first and what they reply in their list */
export interface Partner {
  with?: string;
  /** the skin that it has to wear */
  withSkin?: string;
  side?: "ally" | "enemy";
  speaks?: "first" | "second";
  reply?: string;
}

/** one line: something that is said or heard at a moment of the game */
export interface Line extends Partner {
  id: string;
  moment?: string;
  action?: string;
  perspective?: "fp" | "3p";
  theme?: string;
  /** more about the moment: "last-of-half" */
  detail?: string;
  /** the makers' name */
  event?: string;
  /** the zip file its recordings are in */
  file?: string;
  text?: Texts;
  /** by locale, or "all" for sounds without words */
  recordings: Partial<Record<string, Recording[]>>;

  /** whom it is about, and on which side they are */
  agent?: string;
  /** the list with the reply, when it is not called as the other one is */
  replyIn?: string;
  /** the others that the same line is about */
  more?: Partner[];
  /** the cards that say it: a champion's levels can have a voice each */
  cards?: string[];
  /** who says it, in a list of several */
  speaker?: string;

  team?: "attackers" | "defenders";
  map?: string;
  place?: string;
  slot?: string;
  weapon?: string;
  /** said during the ultimate */
  form?: "ultimate";
  /** "ahribase", or the number of a champion's skin */
  skin?: string | number;
  /** what a taunt is like: "salty" */
  mood?: string;
  /** the buttons of the move it belongs to: "down+S1" */
  input?: string;
}

/** a list with its lines */
export interface SoundList extends Partial<Record<SoundKind, Line[]>> {
  id: string;
  skins?: { id: string; name?: Texts; picture?: string }[];
}

const folderOf = (version: string) => `/${version}/cdragon/sounds/`;

/** Existing VALORANT links open the same voices. Effects of the same agent or map get a second tab. */
export function withEffects(index: SoundsIndex, effects: ListedSounds[]): SoundsIndex {
  const lists = new Map(index.lists.map((entry) => [entry.id, entry]));
  for (const entry of effects) {
    const owner = entry.agent ?? (entry.map ? `map_${entry.map}` : "");
    if (owner) {
      const base = lists.get(owner) ?? { ...entry, id: owner };
      lists.set(owner, { ...base, effectsFile: entry.id, effects: entry.effects });
    } else {
      lists.set(entry.id, entry);
    }
  }
  return { ...index, lists: [...lists.values()] };
}

export async function loadIndex(version: string, signal: AbortSignal) {
  const folder = folderOf(version);
  const index = askService<SoundsIndex>(`${folder}index.json`, signal);
  if (!version.startsWith("val/")) {
    return index;
  }

  // While the backfill runs, a version can still have just its voices.
  const [voices, effects] = await Promise.all([
    index,
    askService<Pick<SoundsIndex, "version" | "lists">>(`${folder}effects.json`, signal).catch(
      () => undefined,
    ),
  ]);
  return effects?.version === voices.version ? withEffects(voices, effects.lists) : voices;
}

export const loadList = (version: string, id: string, signal: AbortSignal) =>
  askService<SoundList>(`${folderOf(version)}${id}.json`, signal);

/** the recordings of a line in a language; those without words are for all */
export const recordingsOf = ({ recordings }: Line, language: string) =>
  recordings[language] ?? recordings.all ?? [];

// The sounds service, on this site under /sounds/.
import { askService } from "../../../lib/service";
import type { Picks } from "./address";

/** a patch that has sounds */
export interface PatchName {
  /** its folder: latest, pbe, 16.23 */
  name: string;
  /** the game's version: 16.24 */
  version: string;
}

/** what a patch has */
export interface PatchSounds {
  /** the game's version of latest: 16.24 */
  version: string;
  /** Riot's locales with voices: en_us, ja_jp */
  languages: string[];
  /** the champions' names in the files: ahri */
  champions: string[];
  /** the banks that are no champion's */
  game: SharedBank[];
}

/** a bank of an announcer, a monster, a map, music and so on */
export interface SharedBank {
  /** its name in the address: npc_map11_atakhan_vo */
  id: string;
  /** its name in the files: NPC_Map11_Atakhan_VO */
  name: string;
  group: string;
  kind: Kind;
}

/** a recording; its file is next to the skin's address */
export interface Recording {
  id: number;
  seconds: number;
  file: string;
}

/** a moment in the game and the recordings it picks from */
export interface SoundEvent {
  /** the game's name: Play_vo_Ahri_Joke3DGeneral ("" for recordings no event is known of) */
  name: string;
  /** the name without the part all of a skin's events share: Joke3DGeneral */
  label: string;
  sounds: Recording[];
}

/** the voice or the effects of a skin */
export type Kind = "voice" | "effects";

/** the sounds that belong together; a skin without its own voice names the bank of another skin */
export interface Bank {
  name: string;
  kind: Kind;
  events: SoundEvent[];
}

/** the sounds of a skin or of a shared bank, in one language */
export interface SkinSounds {
  /** "" for a shared bank */
  champion: string;
  /** the address its files are under, ending in "/" */
  root: string;
  banks: Bank[];
}

const patchRoot = (patch: string) => `/sounds/${patch.split("/")[1]}/`;

/** the patches that have sounds, latest and PBE first */
export const patchNames = async (signal: AbortSignal) =>
  (await askService<{ patches: PatchName[] }>("/sounds/", signal)).patches;

/** champions and languages of a patch ("lol/latest") */
export const patchSounds = (patch: string, signal: AbortSignal) =>
  askService<PatchSounds>(patchRoot(patch), signal);

export async function skinSounds(
  patch: string,
  { language, champion, skin, bank }: Picks,
  signal: AbortSignal,
): Promise<SkinSounds> {
  const whose = bank ? `game/${bank}` : `${champion}/${skin}`;
  const address = `${patchRoot(patch)}${language}/${whose}`;
  const { banks } = await askService<{ banks: Bank[] }>(address, signal);
  return { champion: bank ? "" : champion, root: `${address}/`, banks };
}

/** how many recordings the events have; one that is in several counts once */
export const recordingsIn = (events: SoundEvent[]) =>
  new Set(events.flatMap(({ sounds }) => sounds.map(({ id }) => id))).size;

// The sounds service, on this site under /sounds/.
import { askService } from "../../../lib/service";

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

/** a skin's sounds in one language */
export interface SkinSounds {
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
  { language, champion, skin }: { language: string; champion: string; skin: number },
  signal: AbortSignal,
): Promise<SkinSounds> {
  const address = `${patchRoot(patch)}${language}/${champion}/${skin}`;
  const { banks } = await askService<{ banks: Bank[] }>(address, signal);
  return { champion, root: `${address}/`, banks };
}

/** how many recordings the events have; one that is in several counts once */
export const recordingsIn = (events: SoundEvent[]) =>
  new Set(events.flatMap(({ sounds }) => sounds.map(({ id }) => id))).size;

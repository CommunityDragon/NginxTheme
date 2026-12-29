// One thing of a game whose changes show through all patches, other than a champion of League or TFT: an
// item, a rune, a trait, an agent, a card. Its place in the address is that of its file on the server:
// items/3153.
import type { Entry } from "./files.ts";
import { changesWithNames } from "./own-names.ts";

/** what the page says over the changes of a thing */
export interface Subject {
  kind: string;
  /** the newest patch that changed it, with its name and picture: "lol/16.24" */
  folder: string;
  entry: Entry;
}

const PLACE = /^[a-z0-9]+\/[\w.-]+$/;

/** the thing an address names, "" when it names none */
export function thingIn(address: string) {
  const place = address.toLowerCase();
  return PLACE.test(place) ? place : "";
}

/** where the history of an entry is: "items/3153", "agents/rift" */
export const placeOf = (kind: string, { key, id }: Pick<Entry, "key" | "id">) =>
  `${kind}/${(key || String(id ?? "")).toLowerCase().replaceAll("/", "_")}`;

/** the thing as the newest patch that changed it has it; undefined when that patch does not load */
export async function subjectAt(
  game: string,
  patch: string,
  place: string,
  signal: AbortSignal,
): Promise<Subject | undefined> {
  const [kind] = place.split("/");
  const changes = await changesWithNames(game, patch, "", signal).catch(() => undefined);
  const entry = changes?.numbers
    .find((group) => group.kind === kind)
    ?.entries.find((one) => placeOf(kind, one) === place);
  return entry && { kind, folder: `${game}/${patch}`, entry };
}

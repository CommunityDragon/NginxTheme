// What a pasted id of VALORANT belongs to (lib/valorant-ids), as one of the things that a search finds by name.
import { VALORANT_KINDS } from "../../../lib/kind-words.ts";
import { askService } from "../../../lib/service.ts";
import { agentsLocale, hasAgents } from "../../../lib/valorant.ts";
import { ownerOfId, partWithId, thingWithId, uuidIn } from "../../../lib/valorant-ids.ts";
import { type NamedSeason, withFullNames } from "../../../lib/valorant-seasons.ts";
import { lists, loadNames } from "./name-lists.ts";
import type { Thing } from "./things.ts";

/** the id in the field, where ids are known */
export const idIn = (patch: string, text: string) => (hasAgents(patch) ? uuidIn(text) : undefined);

/** the kinds that the list of names does not have: their names are in their own files */
type FileKind = "passes" | "bundles" | "seasons" | "events";

const FILE_KINDS = ["passes", "bundles", "seasons", "events"];

const isInFile = (kind: string): kind is FileKind => FILE_KINDS.includes(kind);

/** what a row shows of one of them */
interface Filed extends NamedSeason {
  picture?: string | null;
}

async function fromFile(patch: string, kind: FileKind, id: string, signal: AbortSignal) {
  const url = `/${patch}/cdragon/${kind}/${agentsLocale()}.json`;
  const file = await askService<Record<FileKind, Filed[]>>(url, signal);
  const list = kind === "seasons" ? withFullNames(file[kind]) : file[kind];
  const { name = "", picture } = list.find((one) => one.id === id) ?? {};
  return { name, icon: picture ?? undefined };
}

async function fromNames(patch: string, kind: string, key: string, signal: AbortSignal) {
  const names = lists.get(patch) ?? (await loadNames(patch, signal));
  return names.find(({ thing }) => thing.kind === kind && thing.key === key)?.thing;
}

/** undefined for an id that the version does not have, or that belongs to something without a page */
export async function thingOfId(
  patch: string,
  uuid: string,
  signal: AbortSignal,
): Promise<Thing | undefined> {
  const owner = await ownerOfId(patch, uuid);
  const found = owner && thingWithId(owner);
  if (!found) {
    return undefined;
  }

  const { kind, id } = found;
  const word = VALORANT_KINDS[kind];
  // the page is there even when its name is not
  const unnamed: Thing = { kind: word, key: id, name: id };
  if (isInFile(kind)) {
    const { name, icon } = await fromFile(patch, kind, id, signal);
    return { ...unnamed, name: name || id, icon };
  }

  const part = partWithId(owner);
  const key = part ? `${id}/${part.id}` : id;
  if (part?.name === "ability") {
    return (await fromNames(patch, "ability", key, signal)) ?? { ...unnamed, kind: "ability", key };
  }
  const thing = (await fromNames(patch, word, id, signal)) ?? unnamed;
  return part ? { ...thing, kind: "colour", key } : thing;
}

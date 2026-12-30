// The ids that the Riot API, a match and the game's own files have in place of names, such as
// 34306910-4783-d3be-134a-6ea547cf8098: what one of them belongs to.

import { VALORANT_KINDS } from "./kind-words.ts";
import { askService, ServiceError } from "./service.ts";

/** an entry of cdragon/uuids.json */
export interface IdOwner {
  /** the file that has it, null for what no file has */
  kind: string | null;
  /** its id in that file */
  id: string | null;
  /** of what is in no file */
  name?: string | null;
  asset?: string;
  /** a part of it: the id of a colour of a skin, the key of an agent's ability */
  colour?: string;
  ability?: string;
}

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** the id when the text is one, as the files write it */
export function uuidIn(text: string) {
  const word = text.trim().toLowerCase();
  return UUID.test(word) ? word : undefined;
}

/** a list has 16,000 of them, so it is loaded only when one is asked for */
const lists = new Map<string, Promise<Record<string, IdOwner>>>();

/** another search can want the list that a closed one asked for */
const NEVER = new AbortController().signal;

const NOT_FOUND = 404;

async function loadList(version: string) {
  try {
    const url = `/${version}/cdragon/uuids.json`;
    const { uuids } = await askService<{ uuids: Record<string, IdOwner> }>(url, NEVER);
    return uuids;
  } catch (error) {
    if (error instanceof ServiceError && error.status === NOT_FOUND) {
      return {};
    }
    lists.delete(version);
    throw error;
  }
}

/** what an id belongs to in a version ("val/latest"), undefined for one that it does not have */
export async function ownerOfId(version: string, uuid: string): Promise<IdOwner | undefined> {
  const list = lists.get(version) ?? loadList(version);
  lists.set(version, list);
  return (await list)[uuid];
}

type PageKind = keyof typeof VALORANT_KINDS;

const hasPage = (kind: string | null): kind is PageKind => kind !== null && kind in VALORANT_KINDS;

/** the thing with a page that an id leads to: a level leads to its skin, the ranked part to its act */
export const thingWithId = ({ kind, id }: IdOwner) =>
  hasPage(kind) && id !== null ? { kind, id } : undefined;

/** what is picked on that page */
export function partWithId({ colour, ability }: IdOwner) {
  if (colour) {
    return { name: "colour", id: colour };
  }
  return ability ? { name: "ability", id: ability } : undefined;
}

/** what can be said of an id that leads to no page */
export const nameWithId = ({ name, id, asset }: IdOwner) =>
  name || id || (asset ?? "").split("/").pop() || "";

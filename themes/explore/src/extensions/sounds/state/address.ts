// What League's page shows, and its address: ?view=sounds&champion=ahri&skin=14&lang=ja_jp&kind=effects, or
// ?view=sounds&bank=mus_map11 for sounds that are no champion's. &show=others has the list of those, and &q=baron
// what is looked for in a list. The games that have lists of their sounds have another one (state/list-address.ts).

import type { ListAddress, ListPlace } from "../../../lib/list-pages.ts";
import { addressWords, pageAddress } from "../../../lib/page-address.ts";
import type { NoFilters } from "./list-address.ts";
import type { Kind } from "./service";

/** the champions, and the banks that are no champion's (state/shared.ts) */
export const LISTS = ["champions", "others"] as const;
export type List = (typeof LISTS)[number];

/** what the address calls one of each */
const PARAMETERS: Record<List, string> = { champions: "champion", others: "bank" };

/** what is picked of a champion's sounds */
export interface Picked {
  skin: number;
  kind: Kind;
}

/** what is listened to */
export interface Picks extends Picked {
  /** the champion's name in the files: ahri */
  champion: string;
  /** a shared bank (state/shared.ts) instead of a champion, "" for none */
  bank: string;
  /** Riot's locale of the voices, "" for the page's own */
  language: string;
}

/** the picks as a part of the address */
export function partOf({ skin, kind }: Picked) {
  const params = new URLSearchParams();
  if (skin) {
    params.set("skin", String(skin));
  }
  if (kind === "effects") {
    params.set("kind", kind);
  }
  return String(params);
}

export function pickedIn(part: string): Picked {
  const params = new URLSearchParams(part);
  const skin = params.get("skin") ?? "";
  return {
    skin: /^\d{1,3}$/.test(skin) ? Number(skin) : 0,
    kind: params.get("kind") === "effects" ? "effects" : "voice",
  };
}

/** Riot's locale of the voices, "" for the page's own */
export const languageInAddress = () => (addressWords().get("lang") ?? "").toLowerCase();

/** `language` is the one of the voices now */
export function createAddress(language: () => string): ListAddress<List, NoFilters> {
  function read(): ListPlace<List, NoFilters> {
    const params = addressWords();
    for (const kind of [...LISTS].reverse()) {
      const key = (params.get(PARAMETERS[kind]) ?? "").toLowerCase();
      if (key) {
        const part = kind === "champions" ? partOf(pickedIn(pageAddress.now().search)) : "";
        return { kind, key, filters: {}, text: "", part };
      }
    }
    const kind = params.get("show") === "others" ? "others" : "champions";
    return { kind, key: "", filters: {}, text: params.get("q") ?? "", part: "" };
  }

  function write({ kind, key, text, part }: ListPlace<List, NoFilters>) {
    const params = new URLSearchParams({ view: "sounds" });
    const { skin, kind: sounds } = Object.fromEntries(new URLSearchParams(part));
    const parts = key
      ? { [PARAMETERS[kind]]: key, skin, lang: language(), kind: sounds }
      : { show: kind === "others" ? kind : "", q: text };
    for (const [name, value] of Object.entries(parts)) {
      if (value) {
        params.set(name, value);
      }
    }
    return `?${params}`;
  }

  // what is typed looks through both
  return { kinds: LISTS, read, write, isAlike: () => true };
}

// What is listened to, and its address: ?view=sounds&champion=ahri&skin=14&lang=ja_jp&kind=effects, or
// ?view=sounds&bank=mus_map11 for sounds that are no champion's. The games that have lists of their sounds
// have another one (state/list-address.ts).
import type { Kind } from "./service";

/** what the visitor picked */
export interface Picks {
  /** the champion's name in the files: ahri */
  champion: string;
  skin: number;
  /** a shared bank (state/shared.ts) instead of a champion, "" for none */
  bank: string;
  /** Riot's locale of the voices, "" for the page's own */
  language: string;
  kind: Kind;
}

/** the picks in the page's address */
export function picksInAddress(): Picks {
  const params = new URLSearchParams(location.search);
  const skin = params.get("skin") ?? "";
  return {
    champion: (params.get("champion") ?? "").toLowerCase(),
    skin: /^\d{1,3}$/.test(skin) ? Number(skin) : 0,
    bank: (params.get("bank") ?? "").toLowerCase(),
    language: (params.get("lang") ?? "").toLowerCase(),
    kind: params.get("kind") === "effects" ? "effects" : "voice",
  };
}

/** the address of the picks on this page's folder, without the site */
export function addressOf({ champion, skin, bank, language, kind }: Partial<Picks>) {
  const params = new URLSearchParams({ view: "sounds" });
  if (bank) {
    params.set("bank", bank);
  } else if (champion) {
    params.set("champion", champion);
  }
  if (skin && !bank) {
    params.set("skin", String(skin));
  }
  if (language) {
    params.set("lang", language);
  }
  if (kind === "effects" && !bank) {
    params.set("kind", kind);
  }
  return `?${params}`;
}

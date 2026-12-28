// What is listened to, and its address (?view=sounds&champion=ahri&skin=14&lang=ja_jp&kind=effects).
import type { Kind } from "./service";

/** what the visitor picked */
export interface Picks {
  /** the champion's name in the files: ahri */
  champion: string;
  skin: number;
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
    language: (params.get("lang") ?? "").toLowerCase(),
    kind: params.get("kind") === "effects" ? "effects" : "voice",
  };
}

/** the address of the picks on this page's folder, without the site */
export function addressOf({ champion, skin, language, kind }: Partial<Picks>) {
  const params = new URLSearchParams({ view: "sounds" });
  if (champion) {
    params.set("champion", champion);
  }
  if (skin) {
    params.set("skin", String(skin));
  }
  if (language) {
    params.set("lang", language);
  }
  if (kind === "effects") {
    params.set("kind", kind);
  }
  return `?${params}`;
}

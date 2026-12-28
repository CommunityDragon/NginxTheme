// What the page's address says to show. The folder names the character and the skin, ?file= a mesh of
// that folder, and the hash what the visitor picked since: #skin=7&form=magma&clip=Spell1. The hash is
// kept up to date, so the address can be shared.

/** what to show */
export interface Subject {
  /** the character's folder ("ahri", "annietibbers"), "" when the folder names none */
  character: string;
  skin: number;
  /** the .skn the visitor opened, under game/, "" for the skin's own */
  file: string;
}

/** what the visitor picked, undefined where they have not */
export interface Picks {
  skin?: number;
  form?: string;
  clip?: string;
}

/** `prefix` is the page's folder inside the patch: "game/assets/characters/ahri/skins/skin07/" */
export function subjectOf(prefix: string, search: string): Subject {
  const folder = prefix.replace(/^game\//, "");
  const character = /(?:^|\/)characters\/([^/]+)\//.exec(folder)?.[1] ?? "";
  const skin = Number(/\/skins\/skin_?(\d+)\//.exec(folder)?.[1] ?? 0);
  const name = new URLSearchParams(search).get("file") ?? "";
  const isMesh = /^[^/]+\.skn$/i.test(name);
  return { character, skin, file: isMesh ? (folder + name).toLowerCase() : "" };
}

export function readPicks(hash: string): Picks {
  const values = new URLSearchParams(hash.replace(/^#/, ""));
  const skin = values.get("skin") ?? "";
  return {
    skin: /^\d+$/.test(skin) ? Number(skin) : undefined,
    form: values.get("form") ?? undefined,
    clip: values.get("clip") ?? undefined,
  };
}

/** the hash for the picks: "#skin=7&clip=Spell1" */
export function picksHash({ skin, form, clip }: Picks) {
  const values = new URLSearchParams();
  if (skin !== undefined) {
    values.set("skin", String(skin));
  }
  if (form) {
    values.set("form", form);
  }
  if (clip) {
    values.set("clip", clip);
  }
  return `#${values}`;
}

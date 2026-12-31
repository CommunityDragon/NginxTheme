// The names of a version whose lists and files are made of a few things, for the tests of the sound page.
import assert from "node:assert/strict";
import { mock } from "node:test";
import "../list-library.ts";

const { gameOf } = await import("../../src/extensions/sounds/state/games.ts");
type Line = import("../../src/extensions/sounds/state/files.ts").Line;
type SoundKind = import("../../src/extensions/sounds/state/files.ts").SoundKind;

/** the names of a version whose server has these files, by the end of their addresses. The page has no texts for
 *  `later`, what the game got after it was written */
export async function namesFrom(
  version: string,
  lists: object[],
  files: Record<string, unknown>,
  later: string[] = [],
) {
  mock.method(globalThis, "fetch", async (url: string) => {
    const end = Object.keys(files).find((name) => url.includes(name));
    return end ? Response.json(files[end]) : new Response("", { status: 404 });
  });
  const commands = { "need-healing": { en_us: "Need healing" }, commend: { en_us: "Praise" } };
  const index = { version, languages: ["en_us"], commands, lists } as never;
  const names = await gameOf(version)?.loadNames({
    version,
    index,
    t: ((key: string) => (later.includes(key) ? key : `{${key}}`)) as never,
    translated: (words: string) => words,
    signal: new AbortController().signal,
  });
  assert.ok(names);

  /** "moment: title", with whom it is about */
  const say = (list: number, line: object, kind: SoundKind = "voice") => {
    const full = { id: "x", recordings: {}, ...line } as Line;
    const { moment, title, about, skins } = names.read(full, kind, lists[list] as never);
    return [`${moment}: ${title}`, about ?? skins].filter(Boolean).join(" @");
  };
  return { names, say };
}

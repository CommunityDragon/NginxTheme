// What there is to see of each game: the contributes.library of every view's manifest, for the games' home pages
// and the Tools sheet (src/lib/library.ts). A label without a dot is a word of the view's own dictionary
// (src/extensions/<id>/i18n), which withLibrary() copies to library.<id>.<word>, so that a page shows the names
// without loading the view.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { LibraryEntry } from "../../src/api/types.ts";
import type { Manifests } from "./manifests.ts";

type Json = Record<string, unknown>;

const entriesOf = (manifests: Manifests) =>
  [...manifests].flatMap(([owner, { contributes }]) =>
    (contributes?.library || []).map((entry): LibraryEntry & { owner: string } => ({
      owner,
      ...entry,
    })),
  );

/** where a label is in the site's dictionary */
const keyOf = (owner: string, label: string) =>
  label.includes(".") ? label : `library.${owner}.${label}`;

/** virtual:cd-library: all entries in their order, each label as its key */
export function libraryModule(manifests: Manifests) {
  const entries = entriesOf(manifests)
    .sort((one, other) => one.order - other.order)
    .map(({ owner, match, group, links }) => ({
      owner,
      match,
      group,
      links: links.map(({ label, href }) => ({ key: keyOf(owner, label), href })),
    }));
  return `export default ${JSON.stringify(entries)};`;
}

/** a language's dictionary (src/i18n/locales/<tag>.json, parsed) with the names of the views' lists */
export function withLibrary(json: Json, tag: string, manifests: Manifests, src: string): Json {
  const library = { ...(json.library as Json) };
  for (const { owner, links } of entriesOf(manifests)) {
    const words = links.map(({ label }) => label).filter((label) => !label.includes("."));
    const file = join(src, "extensions", owner, "i18n", `${tag}.json`);
    if (words.length === 0 || !existsSync(file)) {
      continue;
    }
    const own = JSON.parse(readFileSync(file, "utf8"));
    for (const word of words) {
      if (tag === "en" && typeof own[word] !== "string") {
        throw new Error(`${owner}: contributes.library has the label ${word}, which ${file} lacks`);
      }
      library[owner] = { ...(library[owner] as Json), [word]: own[word] };
    }
  }
  return { ...json, library };
}

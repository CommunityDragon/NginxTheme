// Everything of a version of VALORANT, each file loaded when something needs it.
import { computed, type ReadonlySignal } from "@preact/signals";
import { createFileLibrary, type FileLibrary, lookupKey } from "../../../lib/file-library.ts";
import { isEnglishIn } from "../../../lib/text-language.ts";
import { agentsLocale } from "../../../lib/valorant.ts";
import { PARAMETERS, type ThingKind } from "./address.ts";
import type { Lists } from "./files.ts";
import { createOwners, type Owners } from "./owners.ts";

export interface Library extends FileLibrary<Lists> {
  /** what belongs to an agent or a theme, as far as both are loaded */
  owners: ReadonlySignal<Owners>;
}

const FILES = Object.keys(PARAMETERS) as ThingKind[];

/** the lists as signals, empty until they are there */
export function createLibrary(version: string, ended: AbortSignal): Library {
  const files = createFileLibrary<Lists>(version, FILES, agentsLocale(), ended);
  const { agents, themes } = files.lists;
  return { ...files, owners: computed(() => createOwners(agents.value, themes.value)) };
}

/** the thing of a kind with an id */
export const thingOf = <K extends ThingKind>(
  library: Pick<Library, "byId">,
  kind: K,
  id: string | null,
): Lists[K][number] | undefined => (id ? library.byId[kind].value.get(lookupKey(id)) : undefined);

/** a text's lang attribute, undefined for the page's language: what is not translated yet is in English */
export const langOf = (library: Pick<Library, "lang">, text: string) =>
  isEnglishIn(library.lang.value ?? window.CD.lang, text) ? "en" : library.lang.value;

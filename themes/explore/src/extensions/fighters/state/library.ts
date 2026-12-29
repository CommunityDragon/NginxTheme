// Everything of a version of 2XKO, each file loaded when something needs it.
import { createFileLibrary, type FileLibrary, lookupKey } from "../../../lib/file-library.ts";
import { isEnglishIn } from "../../../lib/text-language.ts";
import { fightersLocale } from "../../../lib/two-xko.ts";
import { PARAMETERS, type ThingKind } from "./address.ts";
import type { Lists } from "./files.ts";

export type Library = FileLibrary<Lists>;

const FILES = Object.keys(PARAMETERS) as ThingKind[];

/** the lists as signals, empty until they are there */
export const createLibrary = (version: string, ended: AbortSignal): Library =>
  createFileLibrary<Lists>(version, FILES, fightersLocale(), ended);

/** the fighter with an id */
export const fighterOf = (library: Pick<Library, "byId">, id: string | null) =>
  id ? library.byId.fighters.value.get(lookupKey(id)) : undefined;

/** a text's lang attribute, undefined for the page's language: what is not translated yet is in English */
export const langOf = (library: Library, text: string) =>
  isEnglishIn(library.lang.value ?? window.CD.lang, text) ? "en" : library.lang.value;

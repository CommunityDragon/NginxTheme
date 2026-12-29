// Everything of a version of Legends of Runeterra, each file loaded when something needs it.
import { createFileLibrary, type FileLibrary, pickedIn } from "../../../lib/file-library.ts";
import { cardsLocale } from "../../../lib/runeterra.ts";
import { type FileKind, hasFile, type Lists } from "./files.ts";

export interface Library extends FileLibrary<Lists> {
  /** false for what the version does not have yet */
  has: (kind: FileKind) => boolean;
}

const FILES: FileKind[] = [
  "cards",
  "champions",
  "relics",
  "powers",
  "items",
  "adventures",
  "encounters",
  "keywords",
  "regions",
  "sets",
  "words",
];

/** the lists as signals, empty until they are there */
export const createLibrary = (version: string, ended: AbortSignal): Library => ({
  ...createFileLibrary<Lists>(version, FILES, cardsLocale(), ended),
  has: (kind) => hasFile(version, kind),
});

/** the things with these ids, without those the files do not have */
export const pickedFrom = <K extends FileKind>(
  library: Pick<Library, "byId">,
  kind: K,
  ids: Iterable<string>,
): Lists[K][number][] => pickedIn<Lists[K][number]>(library.byId[kind].value, ids);

/** the thing with an id */
export const thingOf = <K extends FileKind>(
  library: Pick<Library, "byId">,
  kind: K,
  id: string | null | undefined,
): Lists[K][number] | undefined => pickedFrom(library, kind, id ? [id] : [])[0];

// Everything of a version of Legends of Runeterra, each file loaded when something needs it.
import { signal } from "@preact/signals";
import {
  createFileLibrary,
  type FileLibrary,
  kindIn,
  pickedIn,
  type Wanted,
} from "../../../lib/file-library.ts";
import { cardsLocale } from "../../../lib/runeterra.ts";
import { ServiceError } from "../../../lib/service.ts";
import { COLLECTIBLES, isCollectible } from "./address.ts";
import { type FileKind, hasFile, type Lists, type Whole } from "./files.ts";

export interface Library extends FileLibrary<Lists, Whole> {
  /** false for what the version does not have yet, and for collectibles that the server has no file of */
  has: (kind: FileKind) => boolean;
}

const FILES: FileKind[] = [
  "cards",
  "champions",
  "relics",
  "powers",
  "items",
  "adventures",
  ...COLLECTIBLES,
  "encounters",
  "keywords",
  "regions",
  "sets",
  "words",
];

const NOT_FOUND = 404;

/** the lists as signals, empty until they are there */
export function createLibrary(version: string, ended: AbortSignal): Library {
  const files = createFileLibrary<Lists, Whole>(version, FILES, cardsLocale(), ended, {
    light: { cards: { word: "card" }, champions: { word: "champion" } },
  });
  const absent = signal<ReadonlySet<FileKind>>(new Set());

  /** not all versions have the files of the collectibles, which only the answer says */
  async function want(name: Wanted<Lists>) {
    const kind = kindIn<Lists>(name);
    try {
      await files.want(name);
    } catch (error) {
      const isMissing = error instanceof ServiceError && error.status === NOT_FOUND;
      if (!isMissing || !isCollectible(kind)) {
        throw error;
      }
      absent.value = new Set([...absent.peek(), kind]);
    }
  }

  return {
    ...files,
    want,
    has: (kind) => hasFile(version, kind) && !absent.value.has(kind),
  };
}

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

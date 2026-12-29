// Everything of a version's models. Their names and pictures are in other files of the game, which are loaded
// with them; without one of those the models have their keys as names.
import { batch, computed, type ReadonlySignal, signal } from "@preact/signals";
import { createFileLibrary, type FileLibrary, lookupKey } from "../../../lib/file-library.ts";
import { gameDataRoot, lolGameDataUrl } from "../../../lib/game-data.ts";
import { getLocalized, langAttributeOf } from "../../../lib/localized.ts";
import { onceEach } from "../../../lib/once-each.ts";
import { askService, ServiceError } from "../../../lib/service.ts";
import { setLocale } from "../../../lib/tft-set.ts";
import { fileUrl } from "../../../lib/version-pictures.ts";
import type { ListedModel, Lists, Unit } from "./files.ts";
import {
  type Arena,
  type Champion,
  type GameNames,
  type Legend,
  type Pictured,
  unitsOf,
} from "./units.ts";

export interface Library extends FileLibrary<Lists> {
  /** the version has no models */
  isEmpty: ReadonlySignal<boolean>;
}

const NOT_FOUND = 404;

/** where a version has its models */
export const folderOf = (version: string) => `/${version}/cdragon/models/`;

/** the units as a signal, empty until they are there */
export function createLibrary(version: string, ended: AbortSignal): Library {
  const units = signal<Unit[]>([]);
  const loaded = signal<ReadonlySet<keyof Lists>>(new Set());
  const set = createFileLibrary<{ champions: Champion[] }>(
    version,
    ["champions"],
    setLocale(version),
    ended,
  );

  async function loadNames(): Promise<GameNames> {
    // League's client has the names of the newest version and of the next one
    const client = version === "tft/pbe" ? "lol/pbe" : "lol/latest";
    const [legends, arenas] = await Promise.all([
      loadPictured<Legend>(client, "companions"),
      loadPictured<Arena>(client, "tftmapskins"),
      set.want("champions").catch(() => undefined),
    ]);
    return {
      champions: set.lists.champions.value,
      legends: legends.things,
      arenas: arenas.things,
      langs: { champions: set.lang.value, legends: legends.lang, arenas: arenas.lang },
      pictureOf: (path) => fileUrl(version, path),
      clientPictureOf: (path) => lolGameDataUrl(client, path),
    };
  }

  const want = onceEach({
    async models() {
      const [models, names] = await Promise.all([loadModels(version, ended), loadNames()]);
      batch(() => {
        units.value = unitsOf(models, names);
        loaded.value = new Set(["models"]);
      });
    },
  });

  return {
    version,
    versionName: set.versionName,
    locale: set.locale,
    lang: set.lang,
    loaded,
    lists: { models: units },
    byId: { models: computed(() => byKeys(units.value)) },
    want,
    isEmpty: computed(() => loaded.value.has("models") && units.value.length === 0),
  };
}

/** none for a version that has no models */
async function loadModels(version: string, ended: AbortSignal): Promise<ListedModel[]> {
  try {
    const url = `${folderOf(version)}models.json`;
    return (await askService<{ models: ListedModel[] }>(url, ended)).models;
  } catch (error) {
    if (error instanceof ServiceError && error.status === NOT_FOUND) {
      return [];
    }
    throw error;
  }
}

/** a list of League's client, by its numbers */
async function loadPictured<T extends Pictured>(client: string, file: string) {
  try {
    const [things, locale] = await getLocalized<T[]>(`${gameDataRoot(client)}v1/${file}.json`);
    const byNumber = new Map(things.map((thing) => [thing.itemId, thing]));
    return { things: byNumber, lang: langAttributeOf(locale) };
  } catch {
    return { things: new Map<number, T>(), lang: undefined };
  }
}

/** a unit is found by the keys of all of its models, and by its champion's */
function byKeys(units: Unit[]) {
  const keys = new Map<string, Unit>();
  for (const unit of units) {
    if (unit.champion) {
      keys.set(lookupKey(unit.champion), unit);
    }
  }
  for (const unit of units) {
    for (const key of unit.forms.flatMap((form) => form.keys)) {
      keys.set(lookupKey(key), unit);
    }
  }
  return keys;
}

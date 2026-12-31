// Everything of a version's models: the list of them, put together with the names and the pictures that the game's
// other files have (state/games.ts).
import { batch, computed, type ReadonlySignal, signal } from "@preact/signals";
import type { Translate } from "../../../lib/dict.ts";
import { type FileLibrary, lookupKey, type Wanted } from "../../../lib/file-library.ts";
import { modelLists } from "../../../lib/models-url.ts";
import { onceByName } from "../../../lib/once-each.ts";
import { askFirst, isMissing } from "../../../lib/service.ts";
import { type Answer, createDetails } from "./details.ts";
import type { ListedModel, Lists, Unit } from "./files.ts";
import type { Contents, Game, Heading } from "./games.ts";

export interface Library extends Omit<FileLibrary<Lists>, "words" | "whole" | "restOf"> {
  headings: ReadonlySignal<Heading[]>;
  /** the version has no models */
  isEmpty: ReadonlySignal<boolean>;
  /** everything about a model of the list, undefined while that is on its way */
  detailsOf: (model: ListedModel) => Answer | undefined;
  wantDetails: (model: ListedModel) => void;
}

/** where a version has its models */
export const folderOf = (version: string) => `/${version}/cdragon/models/`;

/** and the light files of one of them */
export const lightFolderOf = (version: string, key: string) =>
  `/${version}/cdragon/light-models/${key}/`;

/** the units as a signal, empty until they are there */
export function createLibrary(
  game: Game,
  version: string,
  { signal: ended, t }: { signal: AbortSignal; t: Translate },
): Library {
  const contents = signal<Contents>({ units: [], headings: [] });
  const loaded = signal<ReadonlySet<keyof Lists>>(new Set());
  const details = createDetails(version, ended);
  /** the list leaves out what only the page of one model shows */
  let isLight = false;
  const units = computed(() => contents.value.units);
  const names = game.openNames(version, ended, t);

  const want = onceByName<Wanted<Lists>>(async () => {
    const asked = loadModels(version, ended).then((list) => {
      isLight = list.light ?? false;
      return list.models;
    });
    const [models, contentsOf] = await Promise.all([asked, names.load(asked)]);
    batch(() => {
      contents.value = contentsOf(models);
      loaded.value = new Set(["models"]);
    });
  });

  return {
    version,
    versionName: names.versionName,
    locale: names.locale,
    lang: names.lang,
    loaded,
    lists: { models: units },
    byId: { models: computed(() => byKeys(units.value)) },
    headings: computed(() => contents.value.headings),
    want,
    isEmpty: computed(() => loaded.value.has("models") && units.value.length === 0),
    detailsOf: (model) => (isLight ? details.of(model.key) : { model }),
    wantDetails(model) {
      if (isLight) {
        details.want(model.key);
      }
    },
  };
}

interface ModelList {
  models: ListedModel[];
  light?: boolean;
}

/** no models for a version that has none */
async function loadModels(version: string, ended: AbortSignal): Promise<ModelList> {
  try {
    const { file } = await askFirst<ModelList>(modelLists(version), ended);
    return file.light ? { ...file, models: file.models.map(withLook) } : file;
  } catch (error) {
    if (isMissing(error)) {
      return { models: [] };
    }
    throw error;
  }
}

/** the light list says it only of those that look like another one */
const withLook = (model: ListedModel): ListedModel => ({ look: model.key, ...model });

/** a unit is found by the keys of all of its models, and by the one it has on other pages */
function byKeys(units: Unit[]) {
  const keys = new Map<string, Unit>();
  for (const unit of units) {
    if (unit.page) {
      keys.set(lookupKey(unit.page), unit);
    }
  }
  for (const unit of units) {
    for (const key of unit.forms.flatMap((form) => form.keys)) {
      keys.set(lookupKey(key), unit);
    }
  }
  return keys;
}

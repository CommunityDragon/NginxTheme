// The lists of a patch and the words of its screens, each loaded when something needs it.
import { batch, computed, type ReadonlySignal, signal } from "@preact/signals";
import { lookupKey } from "../../../lib/file-library.ts";
import { interfaceFile } from "../../../lib/interface-url.ts";
import type { StateLibrary } from "../../../lib/list-state.ts";
import { onceByName } from "../../../lib/once-each.ts";
import { askService, isMissing } from "../../../lib/service.ts";
import { KINDS, type Kind } from "./address.ts";
import type { ChangesFile, Listed, ListedScreen, Lists, News, Picture } from "./files.ts";

export interface Library extends StateLibrary<Lists> {
  /** where its files lie: "lol/latest" */
  folder: string;
  lists: { [K in Kind]: ReadonlySignal<Lists[K]> };
  /** the patch does not have them (yet) */
  hasNone: ReadonlySignal<boolean>;
  /** the patch that this one is compared with, "" when nobody did */
  before: ReadonlySignal<string>;
}

const NEWS: News[] = ["new", "changed"];

/** says on each thing of a list what the patch did to it */
export function markNews(things: Listed["thing"][], ids: ChangesFile[Kind]) {
  const byId = new Map(NEWS.flatMap((news) => ids[news].map((id) => [id, news] as const)));
  for (const thing of things) {
    thing.news = byId.get(thing.id);
  }
}

/** many of the makers' names start small: "jade ping icon retreat" */
const titled = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);

/** both lists of a folder as signals, empty until they are there */
export function createLibrary(folder: string, ended: AbortSignal): Library {
  const pictures = signal<Picture[]>([]);
  const screens = signal<ListedScreen[]>([]);
  const lists = { pictures, screens };
  const loaded = signal<ReadonlySet<Kind>>(new Set());
  const hasNone = signal(false);
  const before = signal("");

  async function read(kind: Kind) {
    if (!folder) {
      hasNone.value = true;
      throw new Error("No patch of League has the interface of this version");
    }
    try {
      return await askService<Lists>(interfaceFile(folder, `${kind}.json`), ended);
    } catch (error) {
      hasNone.value = isMissing(error);
      throw error;
    }
  }
  /** the lists are worth showing without them */
  let changes: Promise<ChangesFile | undefined> | undefined;
  const readChanges = async () =>
    folder
      ? askService<ChangesFile>(interfaceFile(folder, "changes.json"), ended).catch(() => undefined)
      : undefined;

  const want = onceByName<Kind>(async (kind) => {
    changes ??= readChanges();
    const [file, changed] = await Promise.all([read(kind), changes]);
    if (changed) {
      markNews(file[kind], changed[kind]);
    }
    for (const thing of file[kind]) {
      thing.name = titled(thing.name);
    }
    batch(() => {
      if (kind === "pictures") {
        pictures.value = file.pictures;
      } else {
        screens.value = file.screens;
      }
      before.value = changed?.before ?? "";
      loaded.value = new Set([...loaded.peek(), kind]);
    });
  });

  return {
    folder,
    lists,
    loaded,
    hasNone,
    before,
    byId: { pictures: byIdOf(pictures), screens: byIdOf(screens) },
    want: (name) => want(KINDS.find((kind) => kind === name) ?? "pictures"),
  };
}

const byIdOf = <Thing extends { id: string }>(list: ReadonlySignal<Thing[]>) =>
  computed(() => new Map(list.value.map((thing) => [lookupKey(thing.id), thing])));

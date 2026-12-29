// The texts of a patch as signals: they load once somebody opens them, and the filters are in the address.
import { computed, effect, type ReadonlySignal, signal } from "@preact/signals";
import { langAttributeOf, riotLocale } from "../../../lib/localized";
import { ServiceError } from "../../../lib/service";
import type { Picks } from "./address";
import { EVERY_TEXT } from "./address";
import type { Champion } from "./champions";
import type { Status } from "./changes";
import { type NamedThing, namesOfPatch, textChanges } from "./files";
import { createKeyReader } from "./text-keys";
import { sectionsOf } from "./text-sections";
import {
  createTextSearch,
  narrowed,
  readTexts,
  type TextEntry,
  type Title,
  type Titles,
  titleId,
  withOwnTitles,
} from "./texts";

export type TextList = ReturnType<typeof createTextList>;

/** what the page around the texts knows */
export interface TextListOptions {
  /** the patch's number, "" until it is known */
  version: ReadonlySignal<string>;
  picks: ReadonlySignal<Picks>;
  /** what is typed */
  word: ReadonlySignal<string>;
  /** the champions, none when their list did not load */
  champions: () => Promise<Champion[]>;
}

/** the texts with what they are about */
interface Loaded {
  entries: TextEntry[];
  titles: Titles;
  found: (typed: string) => TextEntry[];
  /** the texts' lang attribute when they are not in the page's language */
  lang?: string;
}

const NOT_FOUND = 404;

export function createTextList(options: TextListOptions, ended: AbortSignal) {
  const { version, picks, word, champions } = options;
  const loaded = signal<Loaded | undefined>(undefined);
  const status = signal<Status>("waiting");
  const isShown = computed(() => picks.value.texts !== undefined);
  const byName = new Intl.Collator(window.CD.lang, { numeric: true }).compare;
  let asked = "";

  async function load(patch: string) {
    if (asked === patch) {
      return;
    }
    asked = patch;
    status.value = "waiting";
    try {
      loaded.value = await loadTexts(patch, champions(), ended);
      status.value = "done";
    } catch (error) {
      if (!ended.aborted) {
        asked = "";
        const isMissing = error instanceof ServiceError && error.status === NOT_FOUND;
        status.value = isMissing ? "none" : "failed";
      }
    }
  }
  const again = () => load(version.peek());

  effect(() => {
    if (isShown.value && version.value) {
      load(version.value);
    }
  });

  const found = computed(() => loaded.value?.found(word.value) ?? []);
  const shown = computed(() => narrowed(found.value, picks.value.texts ?? EVERY_TEXT));
  const sections = computed(() =>
    loaded.value ? sectionsOf(shown.value.shown, loaded.value.titles, byName) : [],
  );
  const lang = computed(() => loaded.value?.lang);

  return { status, isShown, shown, sections, lang, again };
}

async function loadTexts(
  patch: string,
  championList: Promise<Champion[]>,
  ended: AbortSignal,
): Promise<Loaded> {
  const locale = riotLocale();
  const [texts, names, champions] = await Promise.all([
    textChanges(patch, locale, ended),
    // without them the texts are there all the same
    namesOfPatch(`lol/${patch}`, locale, ended).then(
      ({ file }) => file.names,
      () => [],
    ),
    championList,
  ]);

  const things = names.map((thing) => ({ ...thing, id: idInKeys(thing) }));
  const idsOf = (kind: string) =>
    new Set(things.filter((thing) => thing.kind === kind).map(({ id }) => id));
  const subjectOf = createKeyReader({
    champions: champions.map(({ key, id = 0 }) => ({ key, id })),
    runes: new Set(names.filter(({ kind }) => kind === "rune").map(({ key }) => key)),
    augments: idsOf("augment"),
  });
  const entries = readTexts(texts.file, subjectOf);
  const titles = withOwnTitles(entries, titlesOf(patch, things, champions));
  return {
    entries,
    titles,
    found: createTextSearch(entries, titles),
    lang: langAttributeOf(texts.locale),
  };
}

const PICTURE_NAME = /([^/]+?)(?:_(?:small|large))?\.\w+$/;
const PICTURE_FOLDER = /([^/]+)\/[^/]+$/;

/** what the keys of the texts call a thing: runes and augments go by the name of their picture */
function idInKeys({ kind, key, icon = "" }: NamedThing) {
  switch (kind) {
    case "rune":
      return PICTURE_FOLDER.exec(icon)?.[1] ?? key;
    case "augment":
      return PICTURE_NAME.exec(icon)?.[1] ?? key;
    default:
      return key;
  }
}

function titlesOf(patch: string, things: (NamedThing & { id: string })[], champions: Champion[]) {
  const titles = new Map<string, Title>();
  for (const { kind, key, slot, name, icon, id } of things) {
    const title: Title = { name, picture: icon && `/lol/${patch}/${icon}` };
    switch (kind) {
      case "champion":
        titles.set(titleId("champions", key), title);
        break;
      case "ability":
        titles.set(titleId("champions", key, slot ?? ""), title);
        break;
      case "rune":
        // a buff has its number, everything else its name
        titles.set(titleId("runes", key), title);
        titles.set(titleId("runes", id), title);
        break;
      default:
        titles.set(titleId(kind === "item" ? "items" : "augments", id), title);
    }
  }

  // the rest of the page has the champions' names from their own list
  for (const { key, name, icon } of champions) {
    titles.set(titleId("champions", key), { name, picture: icon });
  }
  return titles;
}

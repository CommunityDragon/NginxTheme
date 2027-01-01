// Everything of a version of VALORANT, each file loaded when something needs it.
import { computed, type ReadonlySignal, signal } from "@preact/signals";
import {
  createFileLibrary,
  type FileLibrary,
  kindIn,
  lookupKey,
  type Wanted,
} from "../../../lib/file-library.ts";
import { ServiceError } from "../../../lib/service.ts";
import { isEnglishIn } from "../../../lib/text-language.ts";
import { agentsLocale } from "../../../lib/valorant.ts";
import { withFullNames } from "../../../lib/valorant-seasons.ts";
import { PARAMETERS, type ThingKind } from "./address.ts";
import type { GameEvent, Lists, Whole } from "./files.ts";
import { createOwners, type Owners } from "./owners.ts";
import { createPassFinder, type PassFinder, withoutBlanks } from "./passes.ts";
import { passesOf } from "./seasons.ts";
import { hasKind } from "./versions.ts";

export interface Library extends FileLibrary<Lists, Whole> {
  /** what belongs to an agent or a theme, as far as both are loaded */
  owners: ReadonlySignal<Owners>;
  /** the pass that a thing is from, as far as they are loaded */
  passWith: ReadonlySignal<PassFinder>;
  /** false for what the version does not have, and for a file that the server does not have of it */
  has: (kind: ThingKind) => boolean;
}

const FILES = Object.keys(PARAMETERS) as ThingKind[];

/** older versions get these files one after another, and only the answer says whether one has them */
const NEW_FILES: ThingKind[] = ["passes", "bundles", "seasons", "events"];

/** the kinds with a light list; their pages stand before everything about the thing is there */
const LIGHT = {
  skins: { word: "skin" },
  passes: { word: "pass" },
  sprays: { word: "spray" },
  buddies: { word: "buddy" },
};

export const isLight = (kind: string): kind is keyof typeof LIGHT => kind in LIGHT;

const NOT_FOUND = 404;

/** makes the things of a file what the page works with */
function prepare<K extends ThingKind>(kind: K, things: Lists[K]) {
  switch (kind) {
    case "seasons":
      return withFullNames(things as Lists["seasons"]) as Lists[K];
    case "passes":
      return (things as Lists["passes"]).map(withoutBlanks) as Lists[K];
    default:
      return things;
  }
}

/** the lists as signals, empty until they are there */
export function createLibrary(version: string, ended: AbortSignal): Library {
  const files = createFileLibrary<Lists, Whole>(version, FILES, agentsLocale(), ended, {
    prepare,
    light: LIGHT,
  });
  const { agents, themes, passes } = files.lists;
  const absent = signal<ReadonlySet<ThingKind>>(new Set());

  async function want(name: Wanted<Lists>) {
    const kind = kindIn<Lists>(name);
    try {
      await files.want(name);
    } catch (error) {
      const isMissing = error instanceof ServiceError && error.status === NOT_FOUND;
      if (!isMissing || !NEW_FILES.includes(kind)) {
        throw error;
      }
      absent.value = new Set([...absent.peek(), kind]);
    }
  }

  /** the game has no name for one of them: its pass has */
  const events = computed(() =>
    files.lists.events.value.map((event): GameEvent => {
      const [pass] = event.name ? [] : passesOf(passes.value, "events", event.id);
      return pass ? { ...event, name: pass.name } : event;
    }),
  );
  const eventsById = computed(
    () => new Map(events.value.map((event) => [lookupKey(event.id), event])),
  );

  return {
    ...files,
    lists: { ...files.lists, events },
    byId: { ...files.byId, events: eventsById },
    want,
    owners: computed(() => createOwners(agents.value, themes.value)),
    passWith: computed(() => createPassFinder(passes.value)),
    has: (kind) => hasKind(version, kind) && !absent.value.has(kind),
  };
}

/** the thing of a kind with an id; none for a kind that the page has no files of */
export const thingOf = <K extends ThingKind>(
  library: Pick<Library, "byId">,
  kind: K,
  id: string | null,
): Lists[K][number] | undefined => (id ? library.byId[kind]?.value.get(lookupKey(id)) : undefined);

/** a text's lang attribute, undefined for the page's language: what is not translated yet is in English */
export const langOf = (library: Pick<Library, "lang">, text: string) =>
  isEnglishIn(library.lang.value ?? window.CD.lang, text) ? "en" : library.lang.value;

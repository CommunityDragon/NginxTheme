// What a champion or a thing was in every patch since 11.1, and what each of them changed.
import { computed, effect, type ReadonlySignal, signal } from "@preact/signals";
import { langAttributeOf } from "../../../lib/localized";
import { byVersion, TEST_SERVER } from "../../../lib/versions";
import { addressOf, type Picks } from "./address";
import {
  type Augment,
  type Champion,
  ENGLISH,
  fileOf,
  type Item,
  ifThere,
  locale,
  type Rune,
} from "./files";
import { championSteps, thingSteps, type Version } from "./steps";

type Anything = Champion | Item | Rune | Augment;

/** cdragon/history/champions/en_us/ahri.json of the newest patch */
interface HistoryFile {
  /** the oldest patch there is anything of in this language */
  first: string;
  versions: Version<Anything>[];
}

interface Loaded extends HistoryFile {
  isChampion: boolean;
  /** the texts' lang attribute when they are not in the page's language */
  lang?: string;
}

/** `none`: there is no history of it, or it did not load, which the rest of the page does not need */
export type HistoryStatus = "waiting" | "done" | "none";

export type History = ReturnType<typeof createHistory>;

async function loadHistory({ kind, key }: Picks, stopped: AbortSignal) {
  const isChampion = kind === "champions";
  for (const language of new Set([locale, ENGLISH])) {
    const url = fileOf("lol/latest", `history/${kind}`, key, language);
    const file = await ifThere<HistoryFile>(url, stopped);
    if (file) {
      return { ...file, isChampion, lang: langAttributeOf(language) };
    }
  }
  return undefined;
}

/** `folder` is the page's patch, "lol/latest", and `shown` what it has */
export function createHistory(
  folder: string,
  picks: ReadonlySignal<Picks>,
  shown: ReadonlySignal<Anything | undefined>,
  ended: AbortSignal,
) {
  const [game, channel] = folder.split("/");
  const loaded = signal<Loaded | undefined>(undefined);
  const status = signal<HistoryStatus>("waiting");

  const subject = computed(() => `${picks.value.kind}/${picks.value.key}`);
  effect(() => {
    loaded.value = undefined;
    status.value = "waiting";
    if (subject.value.endsWith("/")) {
      return undefined;
    }
    const running = new AbortController();
    loadHistory(picks.peek(), AbortSignal.any([running.signal, ended])).then(
      (found) => {
        loaded.value = found;
        status.value = found ? "done" : "none";
      },
      () => {
        if (!running.signal.aborted) {
          status.value = "none";
        }
      },
    );
    return () => running.abort();
  });

  /** the versions up to the page's own patch: the files have those of the live ones */
  const versions = computed(() => {
    const all = loaded.value?.versions ?? [];
    if (channel === TEST_SERVER) {
      return shown.value ? [{ patch: channel, data: shown.value }, ...all] : [];
    }
    return channel === "latest" ? all : all.filter(({ patch }) => byVersion(patch, channel) <= 0);
  });

  /** what each patch changed, by an ability's name in the files, STATS_STEPS or THING_STEPS */
  const steps = computed(() => {
    if (!loaded.value || versions.value.length === 0) {
      return undefined;
    }
    const { isChampion, first } = loaded.value;
    return isChampion
      ? championSteps(versions.value as Version<Champion>[], first)
      : thingSteps(versions.value as Version<Item | Rune | Augment>[], first);
  });

  /** the page of the same champion or thing in another patch */
  function pageIn(patch: string) {
    const { kind, key } = picks.value;
    return `/${game}/${patch}/${addressOf({ kind, key })}`;
  }

  return { status, steps, loaded, pageIn };
}

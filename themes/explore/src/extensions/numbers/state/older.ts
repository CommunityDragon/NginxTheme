// The other patches there are, and what is different since the one the visitor compares with.

import { computed, effect, type ReadonlySignal, signal } from "@preact/signals";
import { hasUnits } from "../../../lib/league-units";
import { langAttributeOf } from "../../../lib/localized";
import { hasNumbers } from "../../../lib/numbers-url";
import { addressWords } from "../../../lib/page-address.ts";
import { pageUrl } from "../../../lib/page-url";
import { releaseTimes, TEST_SERVER, versionFoldersOf, versionShown } from "../../../lib/versions";
import { viewRoot } from "../../../lib/view-root.ts";
import type { Picks } from "./address";
import {
  type Augment,
  type Champion,
  type Described,
  ENGLISH,
  fileOf,
  type Item,
  ifThere,
  inMode,
  locale,
  type Rune,
  withParts,
} from "./files";
import { USUAL_MODE } from "./modes";
import { championSince, thingSince } from "./since";

type Anything = Champion | Item | Rune | Augment;

/** the same champion or thing in both patches */
interface Both {
  now: Anything;
  old?: Anything;
  /** the texts' lang attribute when they are not in the page's language */
  lang?: string;
}

export type Older = ReturnType<typeof createOlder>;

/** `failed`: the older patch did not answer */
export type SinceStatus = "off" | "waiting" | "done" | "failed";

/** a champion, or a thing of a list; `isKnown` is false when the patch has no such file */
async function find(patch: string, picks: Picks, language: string, stopped: AbortSignal) {
  const { kind, key } = picks;
  if (kind === "champions") {
    const champion = await ifThere<Champion>(fileOf(patch, kind, key, language), stopped);
    return { isKnown: champion !== undefined, found: champion };
  }
  const file = await ifThere<Record<string, (Item | Rune | Augment)[]>>(
    fileOf(patch, kind, undefined, language),
    stopped,
  );
  const things = file?.[kind] ?? [];
  const thing = things.find(({ id }) => String(id) === key);
  return { isKnown: file !== undefined, found: thing && withParts(things, thing) };
}

/** both in the page's language, or in English when the game did not have that one yet */
async function findBoth(folder: string, picks: Picks, stopped: AbortSignal) {
  const older = `${folder.split("/")[0]}/${picks.since}`;
  let language = locale;
  let old = await find(older, picks, language, stopped);
  if (!old.isKnown && language !== ENGLISH) {
    const inEnglish = await find(older, picks, ENGLISH, stopped);
    if (inEnglish.isKnown) {
      language = ENGLISH;
      old = inEnglish;
    }
  }
  const { found: now } = await find(folder, picks, language, stopped);
  return now && { now, old: old.found, lang: langAttributeOf(language) };
}

/** `folder` is the page's patch, "lol/latest" */
export function createOlder(
  folder: string,
  picks: ReadonlySignal<Picks>,
  mode: ReadonlySignal<string>,
  ended: AbortSignal,
) {
  const [game, channel] = folder.split("/");
  const both = signal<Both | undefined>(undefined);
  const status = signal<SinceStatus>("off");
  const available = signal<string[]>([]);
  const versions = computed(() => {
    const has = picks.value.kind === "units" ? hasUnits : hasNumbers;
    return available.value.filter((version) => has(`${game}/${version}`));
  });
  /** when each of them came out, as far as that is known */
  const times = signal(new Map<string, number>());
  /** the patches are there, or will not be */
  const isListed = signal(false);

  versionFoldersOf(game, ended)
    .then(
      (folders) => {
        available.value = folders.map(({ name }) => name);
        times.value = releaseTimes(folders);
      },
      () => undefined, // the page works without the choice
    )
    .finally(() => {
      isListed.value = true;
    });
  /** the page's patch by its number: latest is the newest one that is live */
  const versionInUse = computed(() => versionShown(versions.value, channel));
  /** the patches before the page's own, newest first */
  const before = computed(() =>
    versions.value
      .slice(versions.value.indexOf(versionInUse.value) + 1)
      .filter((one) => one !== TEST_SERVER),
  );

  /** what is compared, "" for nothing: another game mode needs no other files */
  const subject = computed(() => {
    const { kind, key, since, page } = picks.value;
    return kind !== "units" && since && key && page === "" ? `${kind}/${key}/${since}` : "";
  });

  effect(() => {
    if (subject.value === "") {
      status.value = "off";
      return undefined;
    }
    const running = new AbortController();
    status.value = "waiting";
    findBoth(folder, picks.peek(), AbortSignal.any([running.signal, ended])).then(
      (found) => {
        both.value = found;
        status.value = found ? "done" : "off";
      },
      () => {
        if (!running.signal.aborted) {
          status.value = "failed";
        }
      },
    );
    return () => running.abort();
  });

  /** what is different, once both are there */
  const compared = computed(() => {
    if (status.value !== "done" || !both.value) {
      return undefined;
    }
    const { now, lang } = both.value;
    const inThisMode = <T extends Described>(thing: T) =>
      mode.value === USUAL_MODE ? thing : inMode(thing, mode.value);

    if ("abilities" in now) {
      const old = both.value.old as Champion | undefined;
      const champion = old && championSince(now, old, inThisMode);
      return { lang, isThere: old !== undefined, champion };
    }
    const old = both.value.old as Item | Rune | Augment | undefined;
    return { lang, isThere: old !== undefined, thing: thingSince(now, old, inThisMode) };
  });

  /** the page of the same thing in another patch */
  function toVersion(version: string) {
    const newest = versionShown(versions.value, "latest");
    const { since } = picks.peek();
    const isOlder = versions.value.indexOf(since) > versions.value.indexOf(version);
    const params = addressWords();
    if (!isOlder) {
      params.delete("since");
    }
    // the numbers of a text are counted in the newest one that shows
    if (/\.(?:text|details)/.test(params.get("number") ?? "")) {
      params.delete("number");
      params.delete("rank");
    }
    const folder = viewRoot(`${game}/${version === newest ? "latest" : version}`);
    location.assign(pageUrl(`${folder}?${params}`));
  }

  return {
    versions,
    versionInUse,
    toVersion,
    times,
    isListed,
    before,
    sinceStatus: status,
    compared,
  };
}

// The other patches there are, and what is different since the one the visitor compares with.
import { computed, effect, type ReadonlySignal, signal } from "@preact/signals";
import { langAttributeOf } from "../../../lib/localized";
import { hasNumbers } from "../../../lib/numbers-url";
import { askService, ServiceError } from "../../../lib/service";
import { TEST_SERVER, versionShown, versionsOf } from "../../../lib/versions";
import type { Picks } from "./address";
import {
  type Augment,
  type Champion,
  type Described,
  ENGLISH,
  fileOf,
  type Item,
  inMode,
  locale,
  NOT_FOUND,
  type Rune,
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

/** `failed`: the older patch did not answer */
export type SinceStatus = "off" | "waiting" | "done" | "failed";

const isMissing = (error: unknown) => error instanceof ServiceError && error.status === NOT_FOUND;

/** what an address says is there, or undefined */
async function ifThere<T>(url: string, stopped: AbortSignal) {
  try {
    return await askService<T>(url, stopped);
  } catch (error) {
    if (isMissing(error)) {
      return undefined;
    }
    throw error;
  }
}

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
  return { isKnown: file !== undefined, found: file?.[kind].find(({ id }) => String(id) === key) };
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
  const versions = signal<string[]>([]);

  versionsOf(game, ended).then(
    (all) => {
      versions.value = all.filter((version) => hasNumbers(`${game}/${version}`));
    },
    () => undefined, // the page works without the choice
  );
  /** the page's patch by its number: latest is the newest one that is live */
  const shown = computed(() => versionShown(versions.value, channel));
  /** the patches before the page's own, newest first */
  const before = computed(() =>
    versions.value
      .slice(versions.value.indexOf(shown.value) + 1)
      .filter((one) => one !== TEST_SERVER),
  );

  /** what is compared, "" for nothing: another game mode needs no other files */
  const subject = computed(() => {
    const { kind, key, since } = picks.value;
    return since && key ? `${kind}/${key}/${since}` : "";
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
  function toPatch(version: string) {
    const newest = versionShown(versions.value, "latest");
    const { since } = picks.peek();
    const isOlder = versions.value.indexOf(since) > versions.value.indexOf(version);
    const params = new URLSearchParams(location.search);
    if (!isOlder) {
      params.delete("since");
    }
    location.assign(`/${game}/${version === newest ? "latest" : version}/?${params}`);
  }

  return { versions, shown, before, sinceStatus: status, compared, toPatch };
}

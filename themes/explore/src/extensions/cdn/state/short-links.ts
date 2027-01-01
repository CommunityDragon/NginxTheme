// The page's state as signals: which list or thing shows, what is typed, and the links of the thing with what is
// picked in them.
import { computed, effect, signal } from "@preact/signals";
import { lookupKey } from "../../../lib/file-library";
import { createFileLoading } from "../../../lib/file-loading";
import { createListPages, type ListPicks } from "../../../lib/list-pages";
import type { ListStatus, ListTargetOf } from "../../../lib/list-state";
import { nearestName, spelled } from "../../../lib/nearest-name";
import { cdnHost, isLinked } from "../../../lib/short-links-url";
import { createVersionChoice } from "../../../lib/version-choice";
import { showSubject } from "../../../lib/view-subject";
import {
  createAddress,
  type NoFilters,
  PATTERNS,
  type Picked,
  partOf,
  pickedIn,
  START,
  throughDoor,
} from "./address";
import type { Data, Variant } from "./games/facts";
import { GAMES } from "./games/games";
import { createLibrary } from "./library";
import { linkNames, slugOf } from "./link-names";
import { type LinkStart, urlOf } from "./link-text";
import { oncePerName } from "./once";
import type { Link } from "./service-links";
import { linksOfThing, type ThingLink } from "./thing-links";
import { findIn, isWords, type Thing } from "./things";

export type ShortLinksState = ReturnType<typeof createShortLinks>;

/** a thing in a list */
export interface Listed {
  /** its word in the links, or that of a way to a part of another thing (games/facts.ts, Door) */
  kind: string;
  thing: Thing;
}

/** the things of a kind that show */
export interface Group {
  id: string;
  kind: string;
  things: Listed[];
}

/** the service's own list of its links */
const LINKS = "links";

/** what else a page waits for: the data of a thing, and whether a link is there */
const dataName = (kind: string, { id }: Thing) => `data ${kind}/${id}`;

/** everything of a version ("val/latest"); one that the service has nothing of shows the newest */
export function createShortLinks(asked: string, ended: AbortSignal) {
  const version = isLinked(asked) ? asked : `${asked.split("/")[0]}/latest`;
  const [game, channel] = version.split("/");
  const facts = GAMES[game];
  const host = cdnHost();
  const library = createLibrary(version, facts, ended);
  const { lists } = library;
  const kinds = Object.keys(facts.kinds);
  /** a champion's skins and abilities come right after the champions */
  const listNames = [kinds[0], ...Object.keys(facts.doors), ...kinds.slice(1)];

  const pages = createListPages<string, NoFilters>(createAddress(facts), ended);
  const { picks, list, text, part } = pages;
  const choice = createVersionChoice(version, isLinked, pages.writeAddress, ended);

  // ---- what is loaded ----

  const links = signal<Link[]>([]);
  /** the data of things, and the links that were asked for, by their addresses */
  const data = signal<ReadonlyMap<string, Data | undefined>>(new Map());
  const answers = signal<ReadonlyMap<string, boolean>>(new Map());

  const start = computed(
    (): LinkStart => ({ host, prefix: facts.prefix, version: versionInLinks.value }),
  );
  /** what a link starts with that is asked for on this page's behalf */
  const here: LinkStart = { host, prefix: facts.prefix, version: channel };

  async function wantLinks() {
    links.value = await library.loadLinks();
  }

  async function wantData(name: string) {
    const found = await library
      .load(`${host}/${facts.prefix}${channel}/${name.replace(/^data /, "")}/data`)
      .catch((error) => {
        // the links of one without data are asked for one by one
        if (!ended.aborted && error.status) {
          return undefined;
        }
        throw error;
      });
    data.value = new Map(data.peek()).set(name, found as Data | undefined);
  }

  /** asks the service whether it has a link */
  async function ask(url: string) {
    const isThere = await fetch(url, { method: "HEAD", signal: ended }).then(
      ({ ok }) => ok,
      () => false,
    );
    answers.value = new Map(answers.peek()).set(url, isThere);
  }

  const want = oncePerName((name) => {
    if (name === LINKS) {
      return wantLinks();
    }
    if (name.startsWith("data ")) {
      return wantData(name);
    }
    return name.startsWith("https:") ? ask(name) : library.want(name);
  });

  // ---- the thing that shows ----

  const picked = computed((): Picked => pickedIn(part.value));

  const shown = computed((): Listed | undefined => {
    const { kind, key } = picks.value;
    const asked = lookupKey(key);
    const thing =
      key === ""
        ? undefined
        : lists.value
            .get(kind)
            ?.find(
              ({ id, otherId, english }) =>
                lookupKey(id) === asked || otherId === key || slugOf(english) === asked,
            );
    return thing && { kind, thing };
  });

  const linksOfKind = computed(() => links.value.filter(({ kind }) => kind === picks.value.kind));

  /** the service has a file with everything about the thing */
  const hasData = computed(() => linksOfKind.value.some(({ rest }) => rest === "data"));

  const dataShown = computed((): Data | undefined => {
    const listed = shown.value;
    if (!listed) {
      return undefined;
    }
    const { kind, thing } = listed;
    return hasData.value ? data.value.get(dataName(kind, thing)) : { icon: thing.icon };
  });

  /** the skins of a champion */
  const variants = computed((): Variant[] => {
    const { variants: own } = facts.kinds[picks.value.kind] ?? {};
    return own && dataShown.value ? own.of(dataShown.value) : [];
  });

  /** the links the thing may have */
  const possible = computed((): ThingLink[] => {
    const listed = shown.value;
    if (!listed || (hasData.value && !data.value.has(dataName(listed.kind, listed.thing)))) {
      return [];
    }
    const first = variants.value[0]?.id;
    const { variant } = picked.value;
    return linksOfThing(links.value, {
      kind: listed.kind,
      facts: facts.kinds[listed.kind],
      data: dataShown.value,
      variant: variant === first ? "" : variant,
      hasModels: facts.hasModels(version),
    });
  });

  const questionOf = ({ link, values }: ThingLink) =>
    urlOf(here, link, { ...values, [link.parts[0].name]: shown.value?.thing.id ?? "" });

  /** those it has. A model is large, and the page does not wait for the answer about it */
  const thingLinks = computed(() =>
    possible.value.filter((one) => !one.isAsked || answers.value.get(questionOf(one)) !== false),
  );
  const isModel = ({ link }: ThingLink) => link.type === "model";
  const questions = computed(() => possible.value.filter(({ isAsked }) => isAsked));

  /** the link that is large on the page */
  const current = computed(
    () => thingLinks.value.find(({ key }) => key === picked.value.link) ?? thingLinks.value[0],
  );

  // ---- how the links are written ----

  const versionInLinks = computed(() =>
    picked.value.isFixed ? choice.versionInUse.value || channel : channel,
  );

  const names = computed(() => {
    const listed = shown.value;
    const all = listed && lists.value.get(listed.kind);
    const isOwn = window.CD.edition === "cn";
    return listed && all ? linkNames(listed.thing, all, linksOfKind.value, isOwn) : [];
  });
  const nameInLinks = computed(
    () => names.value.find(({ form }) => form === picked.value.form) ?? names.value[0],
  );

  /** the parts of a link of the thing with what they are now */
  const valuesOf = ({ link, values }: ThingLink) =>
    link.kind === shown.value?.kind
      ? { [link.parts[0].name]: nameInLinks.value?.text ?? "", ...values }
      : values;

  /** the address of a link of the thing, as it is copied */
  function urlOfLink(one: ThingLink) {
    const { language } = picked.value;
    const isSpoken = one.link.languages.includes(language);
    return urlOf(start.value, one.link, valuesOf(one), isSpoken ? language : "");
  }

  // ---- what a page needs ----

  const isFiltered = computed(() => text.value.trim() !== "");

  /** the lists that a page is drawn with */
  const forList = computed(() => {
    const kind = list.value;
    if (kind === PATTERNS) {
      return [];
    }
    if (isFiltered.value) {
      // what is typed looks through everything, first through the list that shows
      return kind === START ? listNames : [kind, ...listNames.filter((name) => name !== kind)];
    }
    return kind === START ? kinds.slice(0, facts.shelves) : [kind];
  });

  const needed = computed(() => {
    const { kind, key } = picks.value;
    const listed = shown.value;
    const isWaiting = listed && hasData.value;
    return [
      LINKS,
      ...forList.value,
      ...(key ? [kind] : []),
      ...(isWaiting ? [dataName(listed.kind, listed.thing)] : []),
      ...questions.value.filter((one) => !isModel(one)).map(questionOf),
    ];
  });
  const loaded = computed(
    () =>
      new Set([
        ...(links.value.length > 0 ? [LINKS] : []),
        ...lists.value.keys(),
        ...data.value.keys(),
        ...answers.value.keys(),
      ]),
  );
  const loading = createFileLoading<string>({ needed, loaded, want, page: picks }, ended);

  // what comes with a page, when it is there
  const beside = computed(() => {
    const own = shown.value ? (facts.kinds[shown.value.kind].own ?? []) : [];
    return [...own, ...questions.value.filter(isModel).map(questionOf)];
  });
  effect(() => {
    for (const name of beside.value) {
      if (!loaded.value.has(name)) {
        want(name).catch(() => undefined);
      }
    }
  });

  /** someone is about to type a name: all lists come, so that it is found with the first letters */
  function wantAll() {
    for (const name of listNames) {
      library.want(name).catch(() => undefined);
    }
  }

  const status = computed((): ListStatus => {
    const { kind, key } = picks.value;
    if (key && lists.value.has(kind) && !shown.value) {
      return "none";
    }
    if (loading.isReady.value) {
      return "done";
    }
    return loading.isFailed.value ? "failed" : "waiting";
  });

  // ---- the lists ----

  const isListed = computed(() => forList.value.every((name) => lists.value.has(name)));
  const isListFailed = computed(() => !isListed.value && loading.isFailed.value);

  /** what is typed leaves of each list, those with the best name first */
  const groups = computed((): Group[] => {
    if (!isListed.value) {
      return [];
    }
    const found = forList.value
      .map((kind) => ({ kind, found: findIn(lists.value.get(kind) ?? [], text.value) }))
      .filter((one) => one.found.length > 0);
    if (isFiltered.value) {
      const kind = list.value;
      const placeOf = (one: (typeof found)[number]) => (one.kind === kind ? -1 : one.found[0].rank);
      found.sort((a, b) => placeOf(a) - placeOf(b));
    }
    return found.map((one) => ({
      id: one.kind,
      kind: one.kind,
      things: one.found.map(({ thing }) => ({ kind: one.kind, thing })),
    }));
  });
  const found = computed(() => groups.value.flatMap(({ things }) => things));
  const known = computed(() =>
    forList.value.flatMap((kind) => (lists.value.get(kind) ?? []).map(({ name }) => spelled(name))),
  );
  /** a name of the lists that is nearly what was typed, when nothing is found; "" for none */
  const nearest = computed(() =>
    isListed.value && found.value.length === 0 ? nearestName(text.value, known.value) : "",
  );

  /** the things of another kind that are of the one that shows */
  const ownOf = (kind: string): Listed[] =>
    (lists.value.get(kind) ?? [])
      .filter(({ about }) => about !== "" && about === shown.value?.thing.name)
      .map((thing) => ({ kind, thing }));

  // ---- the ways from one page to another ----

  /** a skin of a champion is a part of the champion's page */
  function targetOf({ kind, key, part: picked, text: typed }: ListTargetOf<Listed>) {
    const target = throughDoor(facts, { kind, key, part: picked });
    const owner = lists
      .peek()
      .get(target.kind)
      ?.find(({ otherId }) => otherId === target.key);
    return { ...target, key: owner?.id ?? target.key, text: typed };
  }

  function goTo(to: ListTargetOf<Listed>, { isBack = false } = {}) {
    const { kind, key, ...options } = targetOf(to);
    // the way back leads to what is typed now
    pages.writeAddress();
    pages.pick({ kind, key }, { ...options, isBack });
  }

  function linkTo(to: ListTargetOf<Listed>) {
    return { href: pages.linkTo(targetOf(to)).href, onPick: () => goTo(to) };
  }

  /** the copy button of a page that was opened with Enter is the next thing to press */
  const isTyped = signal(false);
  const isEntered = signal(false);

  /** opens what fits best, as soon as it is known */
  function enter() {
    isEntered.value = text.peek().trim() !== "";
  }
  effect(() => {
    const [first] = found.value;
    if (isEntered.value && isListed.value) {
      isEntered.value = false;
      isTyped.value = first !== undefined;
      if (first) {
        goTo({ kind: first.kind, key: first.thing.id });
      }
    }
  });

  /** over the patterns, what is typed looks through everything */
  function type(typed: string) {
    isEntered.value = false;
    pages.type(typed);
    if (list.peek() === PATTERNS) {
      pages.pick({ kind: START, key: "" });
    }
  }

  const change = (changes: Partial<Picked>) =>
    pages.pickPart(partOf({ ...picked.peek(), ...changes }));

  // the tab's title says what this is about
  effect(() => {
    const { kind, key } = picks.value;
    if (key === "") {
      showSubject(undefined);
    } else if (shown.value) {
      const { name, id } = shown.value.thing;
      showSubject({ name, params: { [kind]: id } });
    }
  });

  const words = computed(() => {
    const { kind } = picks.value;
    const [source] = facts.kinds[kind]?.from ?? [];
    return source && isWords(source) ? (lists.value.get(kind) ?? []).map(({ id }) => id) : [];
  });

  return {
    version,
    game,
    channel,
    host,
    facts,
    listNames,
    locale: library.locale,
    lists,
    links,
    linksOfKind,
    picks: picks as { value: ListPicks<string> } & typeof picks,
    list,
    close: () => pages.close(),
    filterSheet: pages.filterSheet,
    text,
    shown,
    status,
    isListed,
    isListFailed,
    groups,
    found,
    nearest,
    isFiltered,
    picked,
    variants,
    thingLinks,
    current,
    data: dataShown,
    /** the words of a kind that has no list */
    words,
    start,
    names,
    nameInLinks,
    valuesOf,
    urlOfLink,
    ownOf,
    isTyped,
    /** the version's number, "" until it is known */
    versions: choice.versions,
    versionInUse: choice.versionInUse,
    toVersion: choice.toVersion,
    change,
    type,
    wantAll,
    enter,
    clearFilters: () => pages.type(""),
    again: loading.load,
    linkTo,
    pick: goTo,
  };
}

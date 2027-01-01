// The state of the page for the games that have lists of their sounds: all but League.
// Which list shows is a page of its own (lib/list-pages); what it is narrowed down by, the language and the
// line that was played last stand in the address too.
import { batch, computed, effect, signal, untracked } from "@preact/signals";
import type { PageExt } from "../../../api";
import { copyText } from "../../../lib/clipboard";
import { lookupKey } from "../../../lib/file-library";
import { languageName } from "../../../lib/language-name";
import { createListPages } from "../../../lib/list-pages";
import { riotLocale } from "../../../lib/localized";
import { ServiceError } from "../../../lib/service";
import { hasSoundLists } from "../../../lib/sounds-url";
import { createVersionChoice } from "../../../lib/version-choice";
import { showSubject } from "../../../lib/view-subject";
import {
  type Line,
  loadIndex,
  loadList,
  recordingsOf,
  SOUND_KINDS,
  type SoundKind,
  type SoundList,
  type SoundsIndex,
} from "./files";
import { type Entry, gameOf, type Names } from "./games";
import {
  addressOf,
  type FILTERS,
  type Filters,
  languagesInAddress,
  type Page,
  placeInAddress,
} from "./list-address";
import { createPlayer, type Part, type SoundGroup, type Takes, type Track } from "./player";
import { addressIn, createRecordings } from "./recordings";
import { momentsOf, narrowed, type Row, rowsByMoment, type SaidLine } from "./rows";
import { createSaving } from "./saving";
import { EFFECT_ORDER, UNASSIGNED } from "./valorant-effects";
import { asWords } from "./words";

const ENGLISH = "en_us";
/** the language picked last, for the next visit; League's page has the same */
const LANGUAGE_KEY = "cd.sounds.lang";
const NOT_FOUND = 404;

/** a list that is there this soon slides in with its lines, else with empty cards */
const WAIT_FOR_LIST_MS = 250;

/** effects without a moment, such as a game's shared ones, can be thousands in one group */
const MOST_EFFECTS = 1000;

/** which recording of a line, and the language as a part of a file's name */
interface PlaceOfLine {
  locale: string;
  place: number;
  tongue: string;
}

/** `noVersion`: it has no sounds; `noList`: it has others than those the address asks for */
export type CatalogStatus = "waiting" | "done" | "noVersion" | "noList" | "failed";

export type Catalog = ReturnType<typeof createCatalog>;

/** the sounds of one version ("val/latest"), starting with what the address says */
export function createCatalog(version: string, ext: PageExt) {
  const { t, signal: ended } = ext;
  const game = gameOf(version);
  const wishes = languagesInAddress();
  const language = signal(wishes.language);
  /** a second language under the first one, "" for none */
  const compared = signal(wishes.compared);
  const languages = () => ({ language: language.peek(), compared: compared.peek() });

  const pages = createListPages<Page, Filters>(
    {
      kinds: ["list"],
      read: placeInAddress,
      write: (place) => addressOf(place, languages()),
      isInPlace: true,
    },
    ended,
  );
  const index = signal<SoundsIndex | undefined>(undefined);
  const names = signal<Names | undefined>(undefined);
  const lists = signal<ReadonlyMap<string, SoundList>>(new Map());
  const failure = signal<CatalogStatus | undefined>(undefined);
  const isPicking = signal(false);
  const recordings = createRecordings(version, ended);
  const saving = createSaving((key) => ext.toast(t(key)), ended);

  /** the list that shows: the address may have a number of a little legend, a card of a champion, or none at all */
  const entry = computed((): Entry | undefined => {
    const key = lookupKey(pages.picks.value.key || (game?.first ?? ""));
    const isIt = (id: string) => lookupKey(id) === key;
    const entries = names.value?.entries ?? [];
    return entries.find(({ id }) => isIt(id)) ?? entries.find(({ aliases }) => aliases?.some(isIt));
  });
  const entryId = computed(() => entry.value?.id ?? "");
  const listed = computed(() => index.value?.lists.find(({ id }) => id === entryId.value));
  const fileId = computed(() => {
    const file = listed.value?.effectsFile;
    return file && kind.value === "effects" ? file : entryId.value;
  });
  const list = computed(() => lists.value.get(fileId.value));
  const status = computed((): CatalogStatus => {
    if (list.value) {
      return "done";
    }
    const isKnown = names.value !== undefined;
    return failure.value ?? (isKnown && !entry.value ? "noList" : "waiting");
  });

  /** the kinds the list has, and the one that shows */
  const kinds = computed(() => SOUND_KINDS.filter((kind) => entry.value?.counts[kind]));
  const kind = computed((): SoundKind => pickedAmong("kind", kinds.value) || firstKind.value);
  /** voices, else what there is most of: a set has hundreds of pieces of music and a few effects */
  const firstKind = computed(() => {
    const { counts = {} } = entry.value ?? {};
    const [most] = [...kinds.value].sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0));
    return counts.voice ? "voice" : most;
  });

  const isEffect = computed(
    () => version.startsWith("val/") && (kind.value === "effects" || kind.value === "music"),
  );
  const order = computed(() => (isEffect.value ? EFFECT_ORDER : (game?.moments ?? [])));
  const isWeapon = computed(
    () =>
      listed.value?.weapon !== undefined ||
      (!names.value &&
        version.startsWith("val/") &&
        pages.picks.value.key.startsWith("effects_weapon_")),
  );

  /** the skins with sounds of their own; one is always picked */
  const skins = computed(() => {
    const { read, skinsOf } = names.value ?? {};
    if (!read || !skinsOf || !listed.value || !list.value) {
      return [];
    }
    if (isWeapon.value) {
      const known = skinsOf(entryId.value);
      const ids = new Set(
        (list.value.effects ?? []).map((line) => String(line.skin ?? UNASSIGNED)),
      );
      // A direct link to a cosmetic-only skin must never silently pick another skin.
      const asked = pages.filters.value.skin?.[0];
      const choices = known.filter(({ id }) => ids.delete(id) || id === asked);
      return [
        ...choices,
        ...Array.from(ids, (id) => ({ id, name: asWords(id), picture: undefined })),
      ];
    }

    const own = new Set<string>();
    for (const one of SOUND_KINDS) {
      for (const line of list.value[one] ?? []) {
        for (const id of read(line, one, listed.value).skins ?? []) {
          own.add(id);
        }
      }
    }
    return skinsOf(entryId.value).filter(({ id }) => own.has(id));
  });
  const skin = computed(
    () =>
      pickedAmong(
        "skin",
        skins.value.map(({ id }) => id),
      ) ||
      (skins.value[0]?.id ?? ""),
  );

  /** the lines of the picked kind and skin, with what the page says about them */
  const lines = computed((): SaidLine[] => {
    const { read } = names.value ?? {};
    const { value: own } = listed;
    if (!read || !own) {
      return [];
    }
    const selected = skin.value;
    const source = list.value?.[kind.value] ?? [];
    const items = isWeapon.value
      ? [
          ...source.filter((line) => (line.skin ?? UNASSIGNED) === selected),
          ...(names.value?.shared?.(selected) ?? []),
        ]
      : source;
    return items
      .map((line) => ({ line, said: read(line, kind.value, own) }))
      .filter(({ said: { skins: own } }) => !own || !skin.value || own.includes(skin.value));
  });

  const moments = computed(() => {
    const ids = momentsOf(lines.value, order.value);
    // Keep an ability link scoped to that slot even when the version has no matching events.
    const slot = pages.filters.value.moment?.[0];
    if (isEffect.value && listed.value?.agent && slot?.startsWith("slot_") && !ids.includes(slot)) {
      ids.push(slot);
    }
    return ids.map((id) => ({ id, name: titleOf(id) }));
  });
  const moment = computed(() =>
    pickedAmong(
      "moment",
      moments.value.map(({ id }) => id),
    ),
  );

  /** whom the lines are about, by name */
  const people = computed(() => {
    const ids = new Set(lines.value.flatMap(({ said }) => said.about ?? []));
    const { compare } = new Intl.Collator(window.CD.lang);
    return [...ids].map((id) => ({ id, name: nameOf(id) })).sort((a, b) => compare(a.name, b.name));
  });
  const about = computed(() =>
    pickedAmong(
      "about",
      people.value.map(({ id }) => id),
    ),
  );

  /** which filters show; on the way to a list those that it should have, so that nothing moves */
  const choices = computed(() => {
    const isWaiting = !list.value;
    const { group = "" } = entry.value ?? {};
    const isVoice = !isWeapon.value && kind.value !== "effects" && kind.value !== "music";
    const isTalking = game?.talking.includes(group || (game?.groups[0] ?? ""));
    return {
      moment:
        isVoice ||
        isWeapon.value ||
        isEffect.value ||
        (isWaiting ? group === "sets" : moments.value.length > 1),
      language: isVoice,
      about: isVoice && (isWaiting ? isTalking : people.value.length > 0),
    };
  });

  const groups = computed((): SoundGroup[] => {
    const left = { moment: moment.value, about: about.value, text: pages.text.value };
    const shown = narrowed(lines.value, left, nameOf);
    return rowsByMoment(shown, order.value, window.CD.lang)
      .map(({ moment: id, rows }) => groupOf(id, rows))
      .filter(({ rows }) => rows.length > 0);
  });
  const tracks = computed(() =>
    groups.value.flatMap(({ rows }) =>
      rows.flatMap(({ takes }) => takes.flatMap((one) => one.tracks)),
    ),
  );
  const player = createPlayer(() => tracks.value, ended);
  const isFiltered = computed(
    () => moment.value !== "" || about.value !== "" || pages.text.value.trim() !== "",
  );

  /** what is picked of a filter, unless this list does not have it */
  function pickedAmong<Choice extends string>(name: (typeof FILTERS)[number], ids: Choice[]) {
    const [picked] = pages.filters.value[name] ?? [];
    return ids.find((id) => id === picked) ?? "";
  }

  function titleOf(id: string) {
    const key = `m_${id}`;
    const action = `action_${id}`;
    const word = isEffect.value && t(action) !== action ? t(action) : t(key);
    const known = names.value?.titleOf?.(id, listed.value) || word;
    return known === key ? asWords(id) : known;
  }

  function nameOf(id: string) {
    return names.peek()?.person(id)?.name ?? "";
  }

  function groupOf(id: string, rows: Row[]): SoundGroup {
    const title = titleOf(id);
    const languages = isEffect.value ? ["all"] : [language.value, compared.value];
    const shown = rows
      .map((row) => ({
        key: row.key,
        title: row.said.title,
        lang: row.said.lang,
        note: row.lines.map((line) => line.event ?? line.id).join("\n"),
        face: names.value?.person(row.said.about ?? "")?.picture,
        takes: languages.filter(Boolean).map((locale) => takesOf(row, locale, title)),
      }))
      .filter(({ takes }) => takes.some((one) => one.tracks.length > 0));

    const count = shown.reduce((sum, { takes }) => sum + takes[0].tracks.length, 0);
    return { key: id, title, count, rows: shown };
  }

  /** the recordings of a row in a language, each once: the game has two names for some lines */
  function takesOf({ said, lines: own }: Row, locale: string, moment: string): Takes {
    const known = new Set<string>();
    const found = own.flatMap((line) =>
      recordingsOf(line, locale).flatMap((recording, place) => {
        const address = `${addressIn(line, recording)}/${line.reply ?? ""}`;
        const isKnown = known.has(address);
        known.add(address);
        return isKnown ? [] : [{ line, recording, place }];
      }),
    );

    const label = compared.value && !isEffect.value ? languageName(locale) : undefined;
    // the same line in two languages: saved side by side, only the name tells them apart
    const isSpoken = !isEffect.value;
    const tongueOf = (line: Line) => (isSpoken && line.recordings[locale] ? `_${locale}` : "");
    const tracks = found.map(({ line, recording, place }, at): Track => {
      const isOnly = recordingsOf(line, locale).length === 1;
      const take = isOnly ? line.id : `${line.id}_${place + 1}`;
      const name = `${take}${tongueOf(line)}`;
      const part = recordings.partOf(line, recording, name);
      return {
        key: [locale, line.id, place, line.with, line.reply].join("/"),
        line: line.id,
        title: line.speaks ? speakersOf(line) : said.title,
        moment,
        take: at + 1,
        takes: found.length,
        parts: line.reply
          ? conversationOf(line, part, { locale, place, tongue: tongueOf(line) })
          : [part],
      };
    });
    return { language: locale, label, tracks };
  }

  /** both names of a conversation, first who speaks first: "Yasuo and Ahri" */
  function speakersOf(line: Line) {
    const own = entry.value?.name ?? "";
    const both = [own, nameOf(line.with ?? "")];
    const inOrder = line.speaks === "second" ? both.reverse() : both;
    return new Intl.ListFormat(window.CD.lang).format(inOrder);
  }

  /** the line with the one that belongs to it, which is in the other's list */
  function conversationOf(line: Line, own: Part, at: PlaceOfLine): Part[] {
    const name = `${line.id}_${line.withSkin ?? line.with}${at.tongue}`;
    const load = async () => {
      const { voice } = await want(line.replyIn ?? line.with ?? "");
      const theirs = voice?.find(({ id }) => id === line.reply);
      const found = theirs ? recordingsOf(theirs, at.locale) : [];
      const recording = found[at.place] ?? found[0];
      if (!theirs || !recording) {
        throw new Error(`no ${line.reply}`);
      }
      return recordings.partOf(theirs, recording, name);
    };
    const reply: Part = {
      async url() {
        const { url } = await load();
        return typeof url === "string" ? url : url();
      },
      file: {
        name: `${name}.ogg`,
        size: own.file?.size ?? 0,
        async load(signal) {
          const { file } = await load();
          return file ? file.load(signal) : new Uint8Array();
        },
      },
    };
    return line.speaks === "second" ? [reply, own] : [own, reply];
  }

  const asked = new Map<string, Promise<SoundList>>();

  /** a list, which is asked for once */
  function want(id: string) {
    const pending = asked.get(id);
    if (pending) {
      return pending;
    }
    const { prepare, opened } = names.peek() ?? {};
    const loading = Promise.all([loadList(version, id, ended), prepare?.(id)]).then(
      ([found]) => opened?.(found) ?? found,
    );
    asked.set(id, loading);
    loading.then(
      (found) => {
        if (!ended.aborted) {
          lists.value = new Map(lists.peek()).set(id, found);
        }
      },
      () => asked.delete(id),
    );
    return loading;
  }

  async function openList(id: string) {
    failure.value = undefined;
    try {
      await want(id);
    } catch {
      if (id === fileId.peek() && !ended.aborted) {
        failure.value = "failed";
      }
    }
  }

  let latest = "";
  /** goes to the page of a list, once its lines are there or it takes too long */
  async function pickList(id: string) {
    latest = id;
    const target = index.peek()?.lists.find((one) => one.id === id);
    const keepEffects = isEffect.peek() && target?.effects;
    const file = keepEffects && target.effectsFile ? target.effectsFile : id;
    const isThere = want(file).catch(() => undefined);
    await Promise.race([isThere, new Promise((resolve) => setTimeout(resolve, WAIT_FOR_LIST_MS))]);
    if (latest === id && id !== entryId.peek()) {
      const filters = keepEffects ? { kind: ["effects"] } : {};
      pages.pick({ kind: "list", key: id }, version.startsWith("val/") ? { filters } : {});
    }
  }

  let chosen = "";
  /** the list of all lists has an entry of the history, so that Back closes it on a phone */
  function openPicker() {
    chosen = "";
    window.history.pushState({ ...window.history.state, isPicking: true }, "");
    isPicking.value = true;
  }

  /** with what was picked in it, if something was */
  function closePicker(id = "") {
    if (isPicking.peek()) {
      chosen = id;
      window.history.back();
    }
  }
  window.addEventListener(
    "popstate",
    () => {
      if (isPicking.peek()) {
        isPicking.value = false;
        if (chosen) {
          pickList(chosen);
        }
      }
    },
    { signal: ended },
  );

  /** the line that is up stays up, in the other language */
  function pickLanguage(locale: string) {
    const before = player.track.peek();
    const isPlaying = player.isPlaying.peek();
    language.value = locale;
    window.CD.setStored(LANGUAGE_KEY, locale);
    pages.writeAddress();

    const same = tracks
      .peek()
      .find(({ line, take }) => line === before?.line && take === before?.take);
    if (!same) {
      player.clear();
    } else if (isPlaying) {
      player.toggle(same);
    } else {
      player.show(same);
    }
  }

  function compareWith(locale: string) {
    compared.value = locale;
    pages.writeAddress();
  }

  const copyLink = () => copyText(ext, window.location.href);

  /** what the lists are called in all languages, once a search needs it */
  const everyName = signal<ReadonlyMap<string, string[]> | undefined>(undefined);
  /** nothing in the reader's language has this name: undefined while the others are on their way */
  function searchFurther() {
    const { everyName: load } = names.peek() ?? {};
    if (everyName.peek()) {
      return;
    }
    const none = new Map<string, string[]>();
    (load?.() ?? Promise.resolve(none)).then(
      (found) => {
        everyName.value = found;
      },
      () => {
        everyName.value = none;
      },
    );
  }

  async function start() {
    failure.value = undefined;
    try {
      const [found, chinese] = await Promise.all([
        loadIndex(version, ended),
        // English words are better than none
        riotLocale() === "zh_cn" ? import("./chinese").catch(() => undefined) : undefined,
      ]);
      const translated = (words: string) => chinese?.inChinese(words, () => undefined) ?? words;
      const known = await game?.loadNames({ version, index: found, t, translated, signal: ended });
      batch(() => {
        index.value = found;
        names.value = known;
        language.value = firstOf(found.languages, [
          language.peek(),
          window.CD.getStored(LANGUAGE_KEY) || "",
          riotLocale(),
          ENGLISH,
        ]);
        compared.value = found.languages.find((one) => one === compared.peek()) ?? "";
      });
    } catch (error) {
      const isMissing = error instanceof ServiceError && error.status === NOT_FOUND;
      failure.value = isMissing ? "noVersion" : "failed";
    }
  }

  // another list: what played is gone, and its lines are asked for
  effect(() => {
    const id = fileId.value;
    if (isWeapon.value) {
      // Changing the skin also changes the playlist, without asking for the weapon again.
      void skin.value;
    }
    untracked(() => {
      player.clear();
      recordings.forget();
      if (id) {
        openList(id);
      }
    });
  });
  // the line in the address is ready to play once it is there
  effect(() => {
    const line = pages.part.value;
    const isThere = list.value !== undefined && line !== "";
    untracked(() => {
      const track = isThere && tracks.value.find((one) => one.line === line);
      if (track && player.track.value?.line !== line) {
        player.show(track);
      }
    });
  });
  // and the address follows what plays
  effect(() => {
    const line = player.track.value?.line;
    if (line && line !== pages.part.peek()) {
      pages.pickPart(line);
    }
  });
  effect(() => {
    const isNamed = pages.picks.value.key !== "";
    const { id, name } = entry.value ?? {};
    showSubject(isNamed && id && name ? { name, params: { list: id } } : undefined);
  });
  start();

  return {
    ...pages,
    pickFilter(name: keyof Filters, ids: string[]) {
      if ((name === "skin" || name === "kind") && version.startsWith("val/")) {
        batch(() => {
          player.clear();
          pages.pickPart("");
          pages.pickFilter("moment", []);
          pages.pickFilter("about", []);
          pages.pickFilter(name, ids);
        });
      } else {
        pages.pickFilter(name, ids);
      }
    },
    isWeapon,
    isEffect,
    /** so many that only those in sight are drawn */
    isLong: computed(() => kind.value !== "voice" && tracks.value.length > MOST_EFFECTS),
    everyName,
    searchFurther,
    ...createVersionChoice(version, hasSoundLists, pages.writeAddress, ended),
    version,
    groupNames: game?.groups ?? [],
    /** a game with only voices has nothing to choose between */
    hasKinds: (game?.kinds.length ?? 0) > 1,
    /** the choices the list will have, as far as they are known before it is there */
    choices,
    index,
    names,
    entry,
    list,
    status,
    kinds,
    kind,
    skins,
    skin,
    moments,
    moment,
    people,
    about,
    language,
    compared,
    groups,
    isFiltered,
    player,
    saving,
    isPicking,
    openPicker,
    closePicker,
    pickList,
    pickLanguage,
    compareWith,
    copyLink,
    again: () => (names.peek() ? openList(fileId.peek()) : start()),
  };
}

/** the first wish that is there, else the first there is */
const firstOf = (there: string[], wishes: string[]) =>
  wishes.find((wish) => there.includes(wish)) ?? there[0] ?? ENGLISH;

// The state of the page for the games that have lists of their sounds: all but League.
// Each list is a page in a sheet over the names of all of them (lib/list-pages); what it is narrowed down by, the
// language and the line that was played last stand in the address too.
import { batch, computed, effect, signal, untracked } from "@preact/signals";
import type { PageExt } from "../../../api";
import { copyText } from "../../../lib/clipboard";
import { lookupKey } from "../../../lib/file-library";
import { folded } from "../../../lib/fold";
import { languageName } from "../../../lib/language-name";
import { createListPages } from "../../../lib/list-pages";
import type { ListStatus } from "../../../lib/list-state";
import { riotLocale } from "../../../lib/localized";
import { nearestName, spelled } from "../../../lib/nearest-name";
import { addressToShare } from "../../../lib/page-address";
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
  createAddress,
  type FILTERS,
  languagesInAddress,
  type NoFilters,
  type Picked,
  partOf,
  pickedIn,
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

const ADDRESS_AFTER_MS = 300;

/** effects without a moment, such as a game's shared ones, can be thousands in one group */
const MOST_EFFECTS = 1000;

/** which recording of a line, and the language as a part of a file's name */
interface PlaceOfLine {
  locale: string;
  place: number;
  tongue: string;
}

/** a list of sounds among the names of all of them */
export interface Listed {
  /** its group */
  kind: string;
  thing: Entry;
}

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

  const index = signal<SoundsIndex | undefined>(undefined);
  const names = signal<Names | undefined>(undefined);
  const groupNames = game?.groups ?? [];
  const pages = createListPages<string, NoFilters>(
    createAddress(groupNames, (id) => entryOf(id)?.group ?? "", languages),
    ended,
  );
  const { picks, text } = pages;
  const lists = signal<ReadonlyMap<string, SoundList>>(new Map());
  /** the version has no sounds */
  const isWithout = signal(false);
  const hasFailed = signal(false);
  const recordings = createRecordings(version, ended);
  const saving = createSaving((key) => ext.toast(t(key)), ended);

  /** the list that was opened last, with what is picked on its page: it plays on when its sheet is closed */
  const last = signal({ key: picks.value.key, part: pages.part.value });
  effect(() => {
    const { key } = picks.value;
    if (key) {
      last.value = { key, part: pages.part.value };
    }
  });
  const open = computed(() => {
    const { key } = picks.value;
    return key ? { key, part: pages.part.value } : last.value;
  });
  const picked = computed(() => pickedIn(open.value.part));

  function change(changes: Picked) {
    const part = partOf({ ...picked.peek(), ...changes });
    if (picks.peek().key) {
      pages.pickPart(part);
    } else {
      last.value = { ...last.peek(), part };
    }
  }

  let writing = 0;
  /** in the filter of the lines; browsers refuse an address for every letter */
  function typeHere(typed: string) {
    pages.part.value = partOf({ ...picked.peek(), text: typed });
    window.clearTimeout(writing);
    writing = window.setTimeout(pages.writeAddress, ADDRESS_AFTER_MS);
  }

  /** the address may have a number of a little legend or a card of a champion for it */
  function entryOf(id: string): Entry | undefined {
    const key = lookupKey(id);
    const isIt = (own: string) => lookupKey(own) === key;
    const entries = names.value?.entries ?? [];
    return entries.find(({ id }) => isIt(id)) ?? entries.find(({ aliases }) => aliases?.some(isIt));
  }

  /** the list that shows, or that was closed last */
  const entry = computed(() => (open.value.key ? entryOf(open.value.key) : undefined));
  const entryId = computed(() => entry.value?.id ?? "");
  const listed = computed(() => index.value?.lists.find(({ id }) => id === entryId.value));
  const fileId = computed(() => {
    const file = listed.value?.effectsFile;
    return file && kind.value === "effects" ? file : entryId.value;
  });
  const list = computed(() => lists.value.get(fileId.value));
  const status = computed((): ListStatus => {
    if (list.value) {
      return "done";
    }
    if (hasFailed.value) {
      return "failed";
    }
    return names.value && !entry.value ? "none" : "waiting";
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
      (!names.value && version.startsWith("val/") && open.value.key.startsWith("effects_weapon_")),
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
      const { skin: asked } = picked.value;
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
    const { moment: slot } = picked.value;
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
    const left = { moment: moment.value, about: about.value, text: picked.value.text ?? "" };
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
    () => moment.value !== "" || about.value !== "" || (picked.value.text ?? "").trim() !== "",
  );

  /** what is picked of a filter, unless this list does not have it */
  function pickedAmong<Choice extends string>(name: (typeof FILTERS)[number], ids: Choice[]) {
    const { [name]: wish } = picked.value;
    return ids.find((id) => id === wish) ?? "";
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
    hasFailed.value = false;
    try {
      await want(id);
    } catch {
      if (id === fileId.peek() && !ended.aborted) {
        hasFailed.value = true;
      }
    }
  }

  let latest = "";
  /** goes to the page of a list, once its lines are there or it takes too long */
  async function pick({ kind, key: id }: { kind: string; key: string }, { isBack = false } = {}) {
    latest = id;
    if (id) {
      const target = index.peek()?.lists.find((one) => one.id === id);
      // from the effects of one to those of the next
      const keepEffects = picks.peek().key !== "" && isEffect.peek() && target?.effects;
      const isThere = want((keepEffects && target.effectsFile) || id).catch(() => undefined);
      await Promise.race([
        isThere,
        new Promise((resolve) => setTimeout(resolve, WAIT_FOR_LIST_MS)),
      ]);
      if (latest === id) {
        // the one that was closed last is as it was
        const closed = id === entryId.peek() ? last.peek().part : "";
        const part = keepEffects ? partOf({ kind: "effects" }) : closed;
        pages.pick({ kind, key: id }, { part, isBack });
      }
      return;
    }
    pages.pick({ kind, key: id });
  }

  function linkTo({ kind, key }: { kind: string; key: string }) {
    return { href: pages.linkTo({ kind, key }).href, onPick: () => void pick({ kind, key }) };
  }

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

  const copyLink = () => copyText(ext, addressToShare());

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

  const collator = new Intl.Collator(window.CD.lang, { numeric: true });
  const entriesByName = computed(() =>
    [...(names.value?.entries ?? [])].sort((a, b) => collator.compare(a.name, b.name)),
  );
  /** nothing in the reader's language is called what is typed */
  const isNowhere = computed(() => {
    const word = folded(text.value.trim());
    return names.value !== undefined && !entriesByName.value.some((one) => fits(one, word));
  });
  effect(() => {
    if (isNowhere.value) {
      untracked(searchFurther);
    }
  });
  const isListed = computed(
    () => names.value !== undefined && !(isNowhere.value && !everyName.value),
  );

  /** the lists of the group that shows; what is typed looks through the others too */
  const shelves = computed(() => {
    const word = folded(text.value.trim());
    const isFound = (one: Entry) =>
      isNowhere.value ? hasWord(everyName.value?.get(one.id) ?? [], word) : fits(one, word);
    const shown = pages.list.value;
    const groups = word ? [shown, ...groupNames.filter((name) => name !== shown)] : [shown];
    return groups
      .map((group) => ({
        id: group,
        kind: group,
        things: entriesByName.value
          .filter((one) => one.group === group && isFound(one))
          .map((thing): Listed => ({ kind: group, thing })),
      }))
      .filter(({ things }) => things.length > 0);
  });
  const found = computed(() => shelves.value.flatMap(({ things }) => things));
  const nearest = computed(() =>
    isListed.value && found.value.length === 0
      ? nearestName(
          text.value,
          entriesByName.value.map(({ name }) => spelled(name)),
        )
      : "",
  );

  async function start() {
    hasFailed.value = false;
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
        const { kind, key } = picks.peek();
        const group = entryOf(key)?.group;
        if (kind === "") {
          pages.list.value = group ?? groupNames[0];
          picks.value = { kind: pages.list.peek(), key };
        }
        language.value = firstOf(found.languages, [
          language.peek(),
          window.CD.getStored(LANGUAGE_KEY) || "",
          riotLocale(),
          ENGLISH,
        ]);
        compared.value = found.languages.find((one) => one === compared.peek()) ?? "";
      });
    } catch (error) {
      isWithout.value = error instanceof ServiceError && error.status === NOT_FOUND;
      hasFailed.value = !isWithout.peek();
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
    const { line = "" } = picked.value;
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
    if (line && line !== picked.peek().line) {
      untracked(() => change({ line }));
    }
  });
  effect(() => {
    const isNamed = picks.value.key !== "";
    const { id, name } = entry.value ?? {};
    showSubject(isNamed && id && name ? { name, params: { list: id } } : undefined);
  });
  start();

  return {
    picks,
    /** the group that shows */
    shownGroup: pages.list,
    groupNames: computed(() =>
      names.value
        ? groupNames.filter((name) => names.value?.entries.some(({ group }) => group === name))
        : groupNames,
    ),
    text,
    type: pages.type,
    clearFilters: () => pages.type(""),
    isFiltered: computed(() => text.value.trim() !== ""),
    filterSheet: pages.filterSheet,
    isListed,
    isListFailed: computed(() => hasFailed.value && !names.value),
    isWithout,
    shelves,
    found,
    nearest,
    shown: computed((): Listed | undefined => {
      const { value: thing } = entry;
      return picks.value.key && thing ? { kind: thing.group, thing } : undefined;
    }),
    pick,
    linkTo,
    close: () => pages.close(),
    picked,
    change,
    typeHere,
    pickFilter(name: (typeof FILTERS)[number], id: string) {
      if ((name === "skin" || name === "kind") && version.startsWith("val/")) {
        batch(() => {
          player.clear();
          change({ line: "", moment: "", about: "", [name]: id });
        });
      } else {
        change({ [name]: id });
      }
    },
    isWeapon,
    isEffect,
    /** so many that only those in sight are drawn */
    isLong: computed(() => kind.value !== "voice" && tracks.value.length > MOST_EFFECTS),
    ...createVersionChoice(version, hasSoundLists, pages.writeAddress, ended),
    version,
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
    isNarrowed: isFiltered,
    player,
    saving,
    pickLanguage,
    compareWith,
    copyLink,
    again: () => (names.peek() ? openList(fileId.peek()) : start()),
  };
}

/** the first wish that is there, else the first there is */
const firstOf = (there: string[], wishes: string[]) =>
  wishes.find((wish) => there.includes(wish)) ?? there[0] ?? ENGLISH;

const hasWord = (names: string[], word: string) =>
  names.some((name) => folded(name).includes(word));

/** in the name, or in the makers' name */
const fits = ({ name, id, search = [] }: Entry, word: string) =>
  word === "" ||
  hasWord([name, ...search], word) ||
  id.toLowerCase().includes(word.replaceAll(" ", ""));

// The page's state as signals: the lists of champions and of everything else, the one of them in the sheet with what
// is picked there (lib/list-pages), and its sounds. What was there stays up until the next skin or language is in,
// so the page does not jump.

import { computed, effect, signal, untracked } from "@preact/signals";
import {
  type ChampionList,
  type ListedChampion,
  loadChampionList,
} from "../../../lib/champion-list";
import { findSkin, fullName, loadSkins, type SkinList } from "../../../lib/champion-skins";
import type { Translate } from "../../../lib/dict";
import { folded } from "../../../lib/fold";
import { createListPages } from "../../../lib/list-pages";
import { riotLocale } from "../../../lib/localized";
import { nearestName, spelled } from "../../../lib/nearest-name";
import { pageAddress } from "../../../lib/page-address";
import { pageUrl } from "../../../lib/page-url";
import { ServiceError } from "../../../lib/service";
import { showSubject } from "../../../lib/view-subject";
import {
  createAddress,
  LISTS,
  type List,
  languageInAddress,
  type Picks,
  partOf,
  pickedIn,
} from "./address";
import type { NoFilters } from "./list-address";
import { inOrder, MOMENTS, type NamedEvent, named, namedShared, withoutTwins } from "./moments";
import { loadOfficialNames, type OfficialList } from "./official";
import { createPlayer, type Track } from "./player";
import {
  type Kind,
  type PatchName,
  type PatchSounds,
  patchNames,
  patchSounds,
  recordingsIn,
  type SharedBank,
  type SkinSounds,
  skinSounds,
} from "./service";
import { banksByGroup, hasOfficialNames, type TitledBank } from "./shared";

const ENGLISH = "en_us";
/** the language picked last, for the next visit */
const LANGUAGE_KEY = "cd.sounds.lang";
const NOT_FOUND = 404;
const TOO_MANY = 429;

/** Safari does not before version 18.4: it gets the same recordings as .wav, which are larger */
const playsOgg = new Audio().canPlayType('audio/ogg; codecs="vorbis"') !== "";

/** how the sounds stand: `noPatch` when this patch has none at all, `noList` when it does not have the champion or the
 *  bank, `none` for this skin */
export type Status = "waiting" | "done" | "none" | "noList" | "noPatch" | "crowded" | "failed";

/** a champion or a bank in a list */
export interface Listed {
  kind: List;
  /** `look` is a class of the picture */
  thing: { id: string; name: string; lang?: string; picture?: string; look?: string };
}

/** a group of events on the page */
export interface Group {
  moment: (typeof MOMENTS)[number];
  events: NamedEvent[];
}

export type Sounds = ReturnType<typeof createSounds>;

/** the sounds of one patch ("lol/latest"), starting with the picks in the address */
export function createSounds(patch: string, t: Translate, ended: AbortSignal) {
  /** Riot's locale of the voices, "" for the page's own */
  const language = signal(languageInAddress());
  const pages = createListPages<List, NoFilters>(
    createAddress(() => language.peek()),
    ended,
  );
  const { text, list } = pages;
  const placeNow = () => ({ ...pages.picks.value, part: pages.part.value });
  /** what was opened last, which plays on when its sheet is closed */
  const last = signal(placeNow());
  effect(() => {
    const place = placeNow();
    if (place.key) {
      last.value = place;
    }
  });
  const picks = computed((): Picks => {
    const { kind, key, part } = pages.picks.value.key ? placeNow() : last.value;
    return {
      champion: kind === "champions" ? key : "",
      bank: kind === "others" ? key : "",
      language: language.value,
      ...pickedIn(part),
    };
  });
  const patches = signal<PatchName[]>([]);
  const patchInfo = signal<PatchSounds | null>(null);
  const championList = signal<ChampionList>({ champions: [] });
  const official = signal<OfficialList | undefined>(undefined);
  const skins = signal<SkinList | undefined>(undefined);
  const sounds = signal<SkinSounds | null>(null);
  const status = signal<Status>("waiting");
  /** the same of the lists */
  const patchStatus = signal<Status>("waiting");
  const filter = signal("");
  let running: AbortController | undefined;
  /** the Chinese for the English names of the files, on a Chinese page */
  const chinese = signal<typeof import("./chinese") | undefined>(undefined);

  const champion = computed(() =>
    championList.value.champions.find(({ key }) => key === picks.value.champion),
  );
  const skin = computed(() => findSkin(skins.value, picks.value.skin));
  /** if the picked bank is one the game has a name for that is not in yet */
  const waitsForNames = computed(() => {
    const { bank: id } = picks.value;
    const picked = patchInfo.value?.game?.filter((one) => one.id === id) ?? [];
    return !official.value && hasOfficialNames(picked);
  });
  /** the banks that are no champion's, by group; the picked one does not change its name and place */
  const bankGroups = computed(() => {
    const { names, lang } = official.value ?? {};
    const banks = waitsForNames.value ? [] : patchInfo.value?.game;
    return banksByGroup(banks ?? [], names, lang, chinese.value?.bankInChinese);
  });
  /** the picked one of them; undefined while a champion is picked */
  const bank = computed(() =>
    bankGroups.value.flatMap(({ banks }) => banks).find(({ id }) => id === picks.value.bank),
  );
  /** the picked kind; a shared bank has only one, which its name says before the list is there */
  const kind = computed<Kind>(() => {
    const { bank: id, kind: picked } = picks.value;
    if (id === "") {
      return picked;
    }
    return bank.value?.kind ?? (id.endsWith("_vo") ? "voice" : "effects");
  });

  /** the events of the picked kind, with their titles, abilities by their key */
  const events = computed(() => {
    const names = new Map(championList.value.champions.map(({ key, name }) => [key, name]));
    const style = {
      champion: (key: string) => names.get(key),
      general: t("general"),
      skin: (number: number) => t("skin", { n: number }),
    };

    const { champion: owner = "", banks = [] } = sounds.value ?? {};
    const found = withoutTwins(
      banks
        .filter((part) => part.kind === kind.value)
        .flatMap((part) =>
          part.events.map((event) =>
            owner ? named(event, owner, style) : namedShared(event, part.name, style),
          ),
        ),
    );

    // the order goes by the keys in the English titles
    const { inChinese } = chinese.value ?? {};
    return inOrder(found).map((event) =>
      inChinese ? { ...event, title: inChinese(event.title, style.champion) } : event,
    );
  });

  /** the events that fit the filter, by moment */
  const groups = computed<Group[]>(() => {
    const words = folded(filter.value).split(/\s+/);
    const shown = events.value.filter(({ title, label }) => {
      const text = folded(`${title} ${label}`);
      return words.every((word) => text.includes(word));
    });
    return MOMENTS.map((moment) => ({
      moment,
      events: shown.filter((event) => event.moment === moment),
    })).filter((group) => group.events.length > 0);
  });

  const tracks = computed(() =>
    groups.value.flatMap((group) => group.events.flatMap((event) => tracksOf(event))),
  );
  const player = createPlayer(() => tracks.value, ended);

  /** an event's recordings, ready to play */
  function tracksOf({ name, title, moment, sounds: recordings }: NamedEvent): Track[] {
    return recordings.map(({ id, seconds, file }, index) => ({
      key: `${name}/${id}`,
      title,
      moment: t(`m_${moment}`),
      take: index + 1,
      takes: recordings.length,
      parts: [
        {
          url: `${sounds.value?.root ?? ""}${playsOgg ? file : file.replace(/\.ogg$/, ".wav")}`,
          seconds,
        },
      ],
    }));
  }

  /** how many recordings each kind has */
  const counts = computed(() => {
    const banks = sounds.value?.banks ?? [];
    const countOf = (wanted: Kind) =>
      recordingsIn(banks.filter((part) => part.kind === wanted).flatMap((part) => part.events));
    return { voice: countOf("voice"), effects: countOf("effects") };
  });

  /** another skin or kind of what shows, or another language of all voices */
  function change({ language: spoken, ...changes }: Partial<Omit<Picks, "champion" | "bank">>) {
    if (spoken) {
      language.value = spoken;
      window.CD.setStored(LANGUAGE_KEY, spoken);
    }
    const { skin, kind } = picks.peek();
    pages.pickPart(partOf({ skin, kind, ...changes }));
  }

  /** one that was closed is as it was; the effects of a champion lead to those of another one */
  function partFor({ kind, key }: { kind: List; key: string }) {
    const { kind: before, key: closed, part } = last.peek();
    if (kind === before && key === closed) {
      return part;
    }
    return key && kind === "champions" ? partOf({ skin: 0, kind: picks.peek().kind }) : "";
  }

  type Target = { kind: List; key: string };
  const pick = (to: Target, { isBack = false } = {}) =>
    pages.pick(to, { part: partFor(to), isBack });
  const linkTo = ({ kind, key }: { kind: string; key: string }) => {
    const to = { kind: LISTS.find((one) => one === kind) ?? LISTS[0], key };
    return { href: pages.linkTo(to).href, onPick: () => pick(to) };
  };

  async function loadPickedSkins() {
    const { champion: asked } = picks.value;
    const list = await loadSkins(patch, asked);
    if (picks.value.champion === asked) {
      skins.value = list;
    }
  }

  const isThere = ({ champion, bank }: Picks) =>
    bank
      ? patchInfo.peek()?.game?.some(({ id }) => id === bank)
      : patchInfo.peek()?.champions.includes(champion);

  let owner = "";
  async function load() {
    running?.abort();
    running = new AbortController();
    const { signal: stopped } = running;
    const { champion, bank } = picks.peek();
    if (owner !== champion + bank) {
      owner = champion + bank;
      player.clear();
      sounds.value = null;
      filter.value = "";
    }
    if (!isThere(picks.peek())) {
      status.value = "noList";
      return;
    }

    status.value = "waiting";
    try {
      const found = await skinSounds(patch, picks.peek(), stopped);
      if (stopped.aborted) {
        return;
      }
      player.clear();
      sounds.value = found;
      status.value = "done";
    } catch (error) {
      if (!stopped.aborted) {
        player.clear();
        sounds.value = null;
        status.value = statusOf(error, "none");
      }
    }
  }

  /** the patches to change to; without them the page has only its own */
  async function loadPatches() {
    patches.value = await patchNames(ended).catch(() => []);
  }

  /** the names of companions and wards; without them their titles stay as the files have them */
  async function loadNames(banks: SharedBank[]) {
    official.value = await loadOfficialNames(patch, banks).catch(() => ({ names: new Map() }));
  }

  /** what the patch has, and how all of it is called */
  async function start() {
    patchStatus.value = "waiting";
    try {
      const [info, words] = await Promise.all([
        patchSounds(patch, ended),
        // English titles are better than none
        riotLocale() === "zh_cn" ? import("./chinese").catch(() => undefined) : undefined,
      ]);
      chinese.value = words;
      language.value = firstOf(info.languages, [
        language.peek(),
        window.CD.getStored(LANGUAGE_KEY) || "",
        riotLocale(),
        ENGLISH,
      ]);
      patchInfo.value = info;
      patchStatus.value = "done";
      loadNames(info.game ?? []);
      const { champions, lang } = await loadChampionList(patch);
      const withSounds = new Set(info.champions);
      championList.value = {
        champions: champions.filter(({ key }) => withSounds.has(key)),
        lang,
      };
    } catch (error) {
      if (!ended.aborted && !patchInfo.value) {
        patchStatus.value = statusOf(error, "noPatch");
      }
    }
  }

  // what shows is asked for once the patch is known, and again for every other skin and language
  const wanted = computed(() => {
    const { champion, bank, skin, language } = picks.value;
    return patchInfo.value && champion + bank ? [champion, bank, skin, language].join("/") : "";
  });
  effect(() => {
    if (wanted.value) {
      untracked(load);
    }
  });
  const championShown = computed(() => (patchInfo.value ? picks.value.champion : ""));
  effect(() => {
    if (championShown.value) {
      untracked(() => {
        skins.value = undefined;
        loadPickedSkins();
      });
    }
  });

  effect(() => {
    if (pages.picks.value.key === "") {
      showSubject(undefined);
    } else if (bank.value) {
      showSubject({ name: bank.value.title, params: { bank: bank.value.id } });
    } else if (champion.value) {
      const { key, name, title } = champion.value;
      showSubject({ name: fullName(name, title), params: { champion: key } });
    }
  });

  // ---- the lists ----

  const isFiltered = computed(() => text.value.trim() !== "");
  const isKnown = {
    champions: computed(() => championList.value.champions.length > 0),
    others: computed(() => {
      const { value: info } = patchInfo;
      return info !== null && (official.value !== undefined || !hasOfficialNames(info.game ?? []));
    }),
  };
  const isListed = computed(
    () =>
      isKnown[list.value].value &&
      (!isFiltered.value || (isKnown.champions.value && isKnown.others.value)),
  );

  /** the things of the list that shows under their headings; what is typed looks through the other one too */
  const shelves = computed(() => {
    const word = folded(text.value.trim());
    const { lang } = championList.value;
    const all = {
      champions: () => [
        {
          id: "champions",
          things: championList.value.champions
            .filter(({ words }) => words.includes(word))
            .map((one) => listedChampion(one, lang)),
        },
      ],
      others: () =>
        bankGroups.value.map(({ group, banks }) => ({
          id: `g_${group}`,
          things: banks.filter(({ words }) => words.includes(word)).map(listedBank),
        })),
    };

    const shown = list.value;
    const lists = word ? [shown, ...LISTS.filter((one) => one !== shown)] : [shown];
    return lists
      .flatMap((kind) => all[kind]().map((shelf) => ({ ...shelf, kind })))
      .filter(({ things }) => things.length > 0);
  });
  const found = computed(() => shelves.value.flatMap(({ things }) => things));
  const nearest = computed(() => {
    if (!isListed.value || !isFiltered.value || found.value.length > 0) {
      return "";
    }
    const banks = bankGroups.value.flatMap(({ banks }) => banks.map(({ title }) => title));
    const names = [...championList.value.champions.map(({ name }) => name), ...banks];
    return nearestName(text.value, names.map(spelled));
  });
  const shown = computed((): Listed | undefined => {
    const { champion: one, bank: other } = picks.value;
    if (pages.picks.value.key === "") {
      return undefined;
    }
    const id = other || one;
    return { kind: other ? "others" : "champions", thing: { id, name: id } };
  });

  // ---- the patches ----

  const [game, current] = patch.split("/");
  const newest = computed(() => patches.value.find(({ name }) => name === "latest")?.version);

  ended.addEventListener("abort", () => running?.abort(), { once: true });
  loadPatches();
  start();
  return {
    picks: pages.picks,
    list,
    text,
    type: pages.type,
    clearFilters: () => pages.type(""),
    isFiltered,
    filterSheet: pages.filterSheet,
    isListed,
    shelves,
    found,
    nearest,
    shown,
    pick,
    linkTo,
    close: () => pages.close(),
    /** the patches with sounds; latest is there by its number */
    versions: computed(() =>
      newest.value
        ? [
            newest.value,
            ...patches.value
              .map(({ name }) => name)
              .filter((name) => name !== "latest" && name !== newest.value),
          ]
        : [current],
    ),
    versionInUse: computed(() => (current === "latest" ? (newest.value ?? current) : current)),
    toVersion(picked: string) {
      pages.writeAddress();
      const name = picked === newest.peek() ? "latest" : picked;
      location.assign(pageUrl(`/${game}/${name}/${pageAddress.now().search}`));
    },
    patchStatus,
    patchInfo,
    championList,
    /** what shows, or was closed last, with what is picked there */
    picked: picks,
    change,
    champion,
    skins,
    skin,
    bank,
    kind,
    sounds,
    status,
    filter,
    groups,
    counts,
    player,
    tracksOf,
    again: () => (patchInfo.value ? load() : start()),
  };
}

const listedChampion = ({ key, name, icon }: ListedChampion, lang?: string): Listed => ({
  kind: "champions",
  thing: { id: key, name, lang, picture: icon, look: "is-framed" },
});

const listedBank = ({ id, title, lang, icon }: TitledBank): Listed => ({
  kind: "others",
  thing: { id, name: title, lang, picture: icon },
});

/** the first wish that is there, else the first there is */
const firstOf = (there: string[], wishes: string[]) =>
  wishes.find((wish) => there.includes(wish)) ?? there[0] ?? ENGLISH;

function statusOf(error: unknown, missing: Status): Status {
  const code = error instanceof ServiceError ? error.status : 0;
  if (code === NOT_FOUND) {
    return missing;
  }
  return code === TOO_MANY ? "crowded" : "failed";
}

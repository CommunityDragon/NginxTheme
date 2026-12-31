// The page's state as signals: the picks, the champions and skins to pick from, and the sounds. What was
// there stays up until the next is in, so the page does not jump.

import { computed, effect, signal } from "@preact/signals";
import { type ChampionList, loadChampionList } from "../../../lib/champion-list";
import { findSkin, fullName, loadSkins, type SkinList } from "../../../lib/champion-skins";
import type { Translate } from "../../../lib/dict";
import { folded } from "../../../lib/fold";
import { riotLocale } from "../../../lib/localized";
import { ServiceError } from "../../../lib/service";
import { showSubject } from "../../../lib/view-subject";
import { addressOf, type Picks, picksInAddress } from "./address";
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
import { banksByGroup, hasOfficialNames } from "./shared";

const ENGLISH = "en_us";
const FIRST_CHAMPION = "ahri";
/** the language picked last, for the next visit */
const LANGUAGE_KEY = "cd.sounds.lang";
const NOT_FOUND = 404;
const TOO_MANY = 429;

/** Safari does not before version 18.4: it gets the same recordings as .wav, which are larger */
const playsOgg = new Audio().canPlayType('audio/ogg; codecs="vorbis"') !== "";

/** how the sounds stand: `noPatch` when this patch has none at all, `none` for this skin */
export type Status = "waiting" | "done" | "none" | "noPatch" | "crowded" | "failed";

/** a group of events on the page */
export interface Group {
  moment: (typeof MOMENTS)[number];
  events: NamedEvent[];
}

export type Sounds = ReturnType<typeof createSounds>;

/** the sounds of one patch ("lol/latest"), starting with the picks in the address */
export function createSounds(patch: string, t: Translate, ended: AbortSignal) {
  const picks = signal<Picks>(picksInAddress());
  /** if the address names what is listened to; without it the page is about every champion */
  const isNamed = signal(picks.value.champion !== "" || picks.value.bank !== "");
  const patches = signal<PatchName[]>([]);
  const patchInfo = signal<PatchSounds | null>(null);
  const championList = signal<ChampionList>({ champions: [] });
  const official = signal<OfficialList | undefined>(undefined);
  const skins = signal<SkinList | undefined>(undefined);
  const sounds = signal<SkinSounds | null>(null);
  const status = signal<Status>("waiting");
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

  function pick(change: Partial<Picks>) {
    const before = picks.value;
    const isNewChampion = Boolean(change.champion) && change.champion !== before.champion;
    // a champion takes the place of a shared bank
    const others = change.champion ? { bank: "", ...(isNewChampion ? { skin: 0 } : {}) } : {};
    picks.value = { ...before, ...others, ...change };
    isNamed.value = true;
    if (picks.value.bank !== before.bank) {
      filter.value = "";
    }

    history.replaceState(history.state, "", addressOf(picks.value));
    if (change.language) {
      window.CD.setStored(LANGUAGE_KEY, change.language);
    }
    if (isNewChampion) {
      skins.value = undefined;
      loadPickedSkins();
    }
    if (change.kind && Object.keys(change).length === 1) {
      return; // both kinds are there already
    }
    load();
  }

  async function loadPickedSkins() {
    const { champion: asked } = picks.value;
    const list = await loadSkins(patch, asked);
    if (picks.value.champion === asked) {
      skins.value = list;
    }
  }

  async function load() {
    running?.abort();
    running = new AbortController();
    const { signal: stopped } = running;
    status.value = "waiting";
    try {
      const found = await skinSounds(patch, picks.value, stopped);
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

  /** what the patch has, then the picks that fit it, then their sounds */
  async function start() {
    status.value = "waiting";
    try {
      const [info, words] = await Promise.all([
        patchSounds(patch, ended),
        // English titles are better than none
        riotLocale() === "zh_cn" ? import("./chinese").catch(() => undefined) : undefined,
      ]);
      chinese.value = words;
      patchInfo.value = info;
      picks.value = {
        ...picks.value,
        champion: info.champions.includes(picks.value.champion)
          ? picks.value.champion
          : FIRST_CHAMPION,
        bank: info.game?.some(({ id }) => id === picks.value.bank) ? picks.value.bank : "",
        language: firstOf(info.languages, [
          picks.value.language,
          window.CD.getStored(LANGUAGE_KEY) || "",
          riotLocale(),
          ENGLISH,
        ]),
      };
      loadPickedSkins();
      load();
      loadNames(info.game ?? []);
      const { champions, lang } = await loadChampionList(patch);
      const withSounds = new Set(info.champions);
      championList.value = {
        champions: champions.filter(({ key }) => withSounds.has(key)),
        lang,
      };
    } catch (error) {
      if (!ended.aborted && !patchInfo.value) {
        status.value = statusOf(error, "noPatch");
      }
    }
  }

  effect(() => {
    if (!isNamed.value) {
      return;
    }
    if (bank.value) {
      showSubject({ name: bank.value.title, params: { bank: bank.value.id } });
    } else if (champion.value && !picks.value.bank) {
      const { key, name, title } = champion.value;
      showSubject({ name: fullName(name, title), params: { champion: key } });
    }
  });
  ended.addEventListener("abort", () => running?.abort(), { once: true });
  loadPatches();
  start();
  return {
    patch,
    patches,
    picks,
    patchInfo,
    championList,
    champion,
    skins,
    skin,
    waitsForNames,
    bankGroups,
    bank,
    kind,
    sounds,
    status,
    filter,
    groups,
    counts,
    player,
    tracksOf,
    pick,
    again: () => (patchInfo.value ? load() : start()),
  };
}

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

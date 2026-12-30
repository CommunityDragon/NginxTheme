// Teamfight Tactics' lists: the champions of the set, its music, the arenas, the little legends, the booms, and
// everything else. The files of the set name the champions and traits, those of what players own the rest.
import { createFileLibrary, lookupKey } from "../../../lib/file-library.ts";
import { hasModels, modelPageUrl } from "../../../lib/models-url.ts";
import { smallPicture } from "../../../lib/small-picture.ts";
import {
  collectionPageUrl,
  hasCollection,
  loadOwned,
  type OwnedList,
  type OwnedThing,
} from "../../../lib/tft-collection.ts";
import { hasSet, setLocale, setPageUrl } from "../../../lib/tft-set.ts";
import { pictureOf } from "../../../lib/version-pictures.ts";
import type { Line, ListedSounds, SoundKind } from "./files.ts";
import type { Entry, NameSources, Names, Said } from "./games.ts";
import { asWords, unglued, withoutNumber } from "./words.ts";

/** a champion or a trait in the files of the set */
interface SetThing {
  id: string;
  key: string;
  name: string;
  icon: string;
}

interface Files {
  champions: SetThing[];
  traits: SetThing[];
}

const GROUPS: Record<string, string> = {
  champion: "champions",
  set: "sets",
  arena: "arenas",
  tactician: "companions",
  boom: "booms",
  trait: "traits",
  portal: "portals",
};

/** the moments of the files that share a part of the page */
const MOMENTS: Record<string, string> = {
  choose: "shop",
  buy: "shop",
  encounter: "meet",
  taunt: "emote",
  joke: "emote",
  laugh: "emote",
  dance: "emote",
  recall: "life",
  respawn: "life",
  gamestart: "match",
  win: "match",
  loss: "match",
  top4: "match",
  elimination: "match",
  transform: "match",
  planning: "round",
  countdown: "round",
  roundstart: "round",
  roundwin: "round",
  roundloss: "round",
  overtime: "round",
  winstreak: "streak",
  winstreakend: "streak",
  lossstreak: "streak",
  lossstreakend: "streak",
  twostar: "upgrade",
  threestar: "upgrade",
  prismatictrait: "trait",
};

/** in front of the songs of a set, which are the parts of its music on the page */
const SONG = "song:";

/** which of the lists of what players own has the names of a kind */
const OWNED = {
  tactician: "legends",
  arena: "arenas",
  boom: "booms",
  portal: "portals",
} as const;

/** a boom has no number in League's client. Its picture has nearly its name: "Boom_AhriPrestigeSpiritBlossom.png"
 *  for boom_ahri_prestige_spiritblossom, "BP_Boom_DonutsT3.png" for the third level of another one */
export const boomKey = (path: string) =>
  (path.toLowerCase().split("/").at(-1) ?? "")
    .replace(/\.png$/, "")
    .replace(/^(?:bp_)?(?:booms?_)?(?:bp_)?/, "")
    .replace(/(?:_booms)?(?:_512)?$/, "")
    .replace(/_?t?[123]$/, "")
    .replace(/chibi|_|style(?:two|2)|pet(?=style)|base$/g, "");

/** the folder of the makers that a picture is in: "boom_donuts", which its sounds have too */
const folderOf = (picture: string) => /\/gamefeatures\/([^/]+)\//.exec(picture)?.[1] ?? "";

/** finds whose sounds a list has: by the number, by the folder, and in League's client by the picture */
export function finderIn({ things }: OwnedList) {
  // of the levels of a boom the first one
  const sorted = [...things].sort((a, b) => b.stars - a.stars);
  const mapBy = (keyOf: (thing: OwnedThing) => string | number) =>
    new Map(sorted.map((thing) => [keyOf(thing), thing] as const));
  const byNumber = mapBy(({ itemId }) => itemId);
  const byFolder = mapBy(({ picture }) => folderOf(picture));
  const byPicture = mapBy(({ key, picture }) => key || boomKey(picture));

  return ({ id, kind, itemIds: [number = -1] = [] }: ListedSounds) =>
    byNumber.get(number) ??
    byFolder.get(id) ??
    (kind === "boom" ? byPicture.get(boomKey(id)) : undefined);
}

export async function loadTftNames(sources: NameSources): Promise<Names> {
  const { version, index, t, translated, signal } = sources;
  const files: (keyof Files)[] = ["champions", "traits"];
  const library = createFileLibrary<Files>(version, files, setLocale(version), signal);
  const [tactician, arena, boom, portal] = await Promise.all([
    loadOwned(version, OWNED.tactician, signal),
    loadOwned(version, OWNED.arena, signal),
    loadOwned(version, OWNED.boom, signal),
    loadOwned(version, OWNED.portal, signal),
    ...files.map((file) => library.want(file).catch(() => undefined)),
  ]);

  const byKey = (things: SetThing[]) =>
    new Map(things.map((thing) => [lookupKey(thing.key), thing]));
  const champions = byKey(library.lists.champions.value);
  const traits = byKey(library.lists.traits.value);
  const setLang = library.lang.value;
  const owned = new Map(
    Object.entries({ tactician, arena, boom, portal }).map(([kind, list]) => [
      kind,
      { find: finderIn(list), lang: list.lang },
    ]),
  );

  /** the page and the names of a champion or a trait of the set */
  function namesInSet({ id, kind, champions: keys = [] }: ListedSounds) {
    if (kind !== "trait" && kind !== "champion") {
      return undefined;
    }
    const found =
      kind === "trait" ? traits.get(id.replace("trait_", "")) : champions.get(keys[0] ?? id);
    return (
      found && {
        name: found.name,
        lang: setLang,
        aliases: keys,
        picture: pictureOf(version, found.icon, 80),
        look: kind === "trait" ? "is-sign" : undefined,
        page: hasSet(version) ? setPageUrl(version, kind, found.key) : undefined,
      }
    );
  }

  /** the names of what players own */
  function namesOfOwned(list: ListedSounds) {
    const { kind = "", itemIds = [] } = list;
    const { find, lang } = owned.get(kind) ?? {};
    const found = find?.(list);
    return (
      found && {
        name: found.name,
        lang,
        picture: smallPicture(found.picture, 80),
        aliases: itemIds.map(String),
        page: ownedPage(kind as keyof typeof OWNED, found.key, itemIds[0]),
      }
    );
  }

  /** what is in the game's own lists has a page, and what has a number a 3D model */
  function ownedPage(kind: keyof typeof OWNED, key: string, number = 0) {
    if (key && hasCollection(version)) {
      return collectionPageUrl(version, OWNED[kind], key);
    }
    return number && hasModels(version) ? modelPageUrl(version, String(number)) : undefined;
  }

  /** the makers' words, which are English */
  function ownName({ id, kind, name }: ListedSounds) {
    const own = id.replace(`${kind}_`, "");
    return kind === "set" && /^\d+$/.test(own)
      ? { name: t("set", { n: own }) }
      : { name: name || asWords(own), lang: "en" };
  }

  const entryOf = (list: ListedSounds): Entry => {
    const { id, kind = "", voice, effects, music } = list;
    return {
      id,
      group: GROUPS[kind] ?? "others",
      counts: { voice, effects, music },
      ...(namesInSet(list) ?? namesOfOwned(list) ?? ownName(list)),
    };
  };

  /** what a voice line says, without who says it and the numbers: "a_ahriskin04_move2dfirst01" */
  function voiceTitle(id: string, speaker: string) {
    const [name] = speaker.split("_");
    const said = withoutNumber(id.replace(/_noloc$/, ""))
      .replace(/^a_announcer_tft_(?:hexbattle_on|soulfighter_)/, "")
      .replace(/^a_[a-z]+?(?:_?skin\d+|_base)_/, "")
      .replace(/^a_/, "")
      // "a_aphelios_aphelios_spell3dqcast", and "a_elisespider_joke2dgeneral" for another form
      .replace(new RegExp(`^(?:${name}_?)+`), "");
    const [, before = "", target] = /^(?:(\w+)_)?[a-z]+[23]d(\w*)$/.exec(said) ?? [];
    if (target === undefined) {
      return phrase(said);
    }
    return [before && phrase(before), targetTitle(target)].filter(Boolean).join(" · ");
  }

  /** after "2d" or "3d" a name says to whom it is said, or which ability it is: "qcast" */
  function targetTitle(target: string) {
    const champion = champions.get(target);
    if (champion) {
      return champion.name;
    }
    const [, slot, rest] =
      /^([pqwer]\d?)(cast|hit|end|ready|max|stun|start)(?:\w*)$/.exec(target) ?? [];
    if (slot) {
      return `${slot.toUpperCase()} · ${phrase(rest)}`;
    }
    const isPlain = /^(?:general|standard|basic)?$/.test(target);
    return isPlain ? "" : phrase(target.replace(/(?<=\w)(?:general|standard)$/, ""));
  }

  const phrase = (name: string) => translated(asWords(name.split("_").map(unglued).join(" ")));

  /** an effect, without the words that all of its list have */
  function effectTitle(id: string, list: ListedSounds) {
    const own = id
      .replace(/^a_(?:sfx_|vfx_|mus_)?/, "")
      .replace(/^(?:tft\d*_)?(?:env_|pet_|dmg_|trait_|portal_|emotes_)?/, "")
      .replace(/^set\d+_(?:\d_)?/, "")
      .replace(/3d(?=_|$)/, "")
      .replace(EFFECT_ENDING, (_, ending: string) => `_${EFFECT_ENDINGS[ending]}`);
    const words = own.split("_");
    const known = new Set(list.id.split("_"));
    const start = words.findIndex((word) => !known.has(word) && !/^(?:skin\d+|base)$/.test(word));
    return phrase(words.slice(Math.max(0, start)).join("_"));
  }

  /** the music of a set is made of songs, and each of them of many recordings:
   *  "a_music_me_set19_disco_top_act2_prep_gold_a" */
  function songIn(id: string) {
    const [, song, rest] = /^a_music_me_set\d+_([a-z\d]+)_(\w+)$/.exec(id) ?? [];
    return song ? { song, title: phrase(rest.replace(/act(\d)/, "act_$1")) } : undefined;
  }

  function read(line: Line, kind: SoundKind, list: ListedSounds): Said {
    if (kind === "voice") {
      const { moment, id } = line;
      const title = voiceTitle(id, list.id);
      return {
        moment: MOMENTS[moment ?? ""] ?? (moment || "other"),
        title: title || t("general"),
        isGeneral: title === "",
      };
    }
    const found = kind === "music" && songIn(line.id);
    return found
      ? { moment: SONG + found.song, title: found.title }
      : { moment: "any", title: effectTitle(line.id, list) };
  }

  return {
    entries: index.lists.map(entryOf),
    read,
    person: () => undefined,
    /** songs are named after champions and traits */
    titleOf(moment) {
      const song = moment.startsWith(SONG) ? moment.slice(SONG.length) : "";
      return song && (champions.get(song)?.name ?? traits.get(song)?.name ?? asWords(song));
    },
  };
}

/** what the last letters of an effect's name stand for */
const EFFECT_ENDINGS: Record<string, string> = {
  oc: "cast",
  oh: "hit",
  ohf: "hit",
  oba: "active",
  oml: "missile",
  omc: "missile_cast",
};

const EFFECT_ENDING = /_(oc|ohf?|oba|oml|omc)$/;

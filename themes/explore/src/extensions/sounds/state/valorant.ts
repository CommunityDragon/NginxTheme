// VALORANT's lists: the names of voices, weapons, skins, abilities and maps.
import { createFileLibrary, fileOf, lookupKey } from "../../../lib/file-library.ts";
import { askService } from "../../../lib/service.ts";
import type { Side } from "../../../lib/small-picture.ts";
import { agentsLocale, agentsPageUrl } from "../../../lib/valorant.ts";
import { pictureOf } from "../../../lib/version-pictures.ts";
import { ownText, wordFor } from "../../../lib/words.ts";
import { type Line, type ListedSounds, loadList } from "./files.ts";
import type { Entry, NameSources, Names } from "./games.ts";
import { effectOf, UNASSIGNED } from "./valorant-effects.ts";
import { asWords } from "./words.ts";

interface Named {
  id: string;
  name: string;
}

interface Agent extends Named {
  portraits: { icon: string | null };
  abilities: { slot: string; name: string }[];
}

interface GameMap extends Named {
  preview: string | null;
}

/** the files that have the names */
interface Files {
  agents: Agent[];
  maps: GameMap[];
  modes: Named[];
  weapons: (Named & { icon: string | null; picture: string | null })[];
  skins: (Named & {
    weapon: string;
    theme: string | null;
    isStandard: boolean;
    picture: string | null;
  })[];
  themes: Named[];
}

const FILES: (keyof Files)[] = ["agents", "maps", "modes", "weapons", "themes"];

const ENGLISH = "en_us";

export async function loadValorantNames(sources: NameSources): Promise<Names> {
  const { version, index, t, translated, signal } = sources;
  const locale = agentsLocale();
  const library = createFileLibrary<Files>(version, [...FILES, "skins"], locale, signal, {
    light: { skins: { word: "skin" } },
  });
  const weapons = new Map(
    index.lists.filter((list) => list.weapon).map((list) => [list.id, list.weapon]),
  );
  const search = new Map<string, string[]>();
  async function otherNames(language: string) {
    if (language === locale || weapons.size === 0) {
      return;
    }
    const file = await askService<Pick<Files, "weapons">>(
      fileOf(version, "weapons", language),
      signal,
    );
    for (const { id, name } of file.weapons) {
      search.set(id, [...(search.get(id) ?? []), name]);
    }
  }

  // without one of them its names are the ids
  await Promise.allSettled([
    ...FILES.map((file) => library.want(file)),
    otherNames(ENGLISH),
    otherNames("zh_cn"),
  ]);
  const lang = library.lang.value;
  const nameIn = (file: keyof Files, id = "") =>
    library.byId[file].value.get(lookupKey(id))?.name ?? asWords(id);
  const agentOf = (id = "") => library.byId.agents.value.get(lookupKey(id));
  const faceOf = (id = "", side: Side = 320) =>
    pictureOf(version, agentOf(id)?.portraits.icon ?? null, side);

  function entryOf(list: ListedSounds): Entry {
    const { id, kind, agent, map, theme, weapon, voice, effects, music } = list;
    const shared = { id, lang, counts: { voice, effects, music } };
    if (weapon) {
      const gun = library.byId.weapons.value.get(weapon);
      return {
        ...shared,
        group: "weapons",
        name: nameIn("weapons", weapon),
        picture: pictureOf(version, gun?.picture ?? gun?.icon ?? null, 320),
        look: "is-weapon",
        search: search.get(weapon),
        page: agentsPageUrl(version, "weapon", weapon),
      };
    }
    if (agent) {
      return {
        ...shared,
        group: "agents",
        name: nameIn("agents", agent),
        picture: faceOf(agent),
        page: agentsPageUrl(version, "agent", agent),
      };
    }

    if (map) {
      const { preview = null } = library.byId.maps.value.get(lookupKey(map)) ?? {};
      return {
        ...shared,
        group: "maps",
        name: nameIn("maps", map),
        picture: pictureOf(version, preview, 320),
        page: agentsPageUrl(version, "map", map),
      };
    }

    if (kind && (effects || music)) {
      return { ...shared, lang: undefined, group: "others", name: wordFor(t, "list", kind) };
    }
    if (theme) {
      return { ...shared, group: "others", name: nameIn("themes", theme) };
    }
    if (kind === "announcer" && id !== "announcer") {
      return { ...shared, group: "announcers", name: nameIn("modes", id) };
    }
    return {
      ...shared,
      lang: undefined,
      group: kind === "announcer" ? "announcers" : "others",
      name: kind === "announcer" ? t("list_announcer") : otherName(kind),
    };
  }

  /** what the game writes for it, as for all commands and for a praise; else the makers' words */
  function whatHappens({ detail }: Line) {
    if (!detail) {
      return "";
    }
    const texts = index.commands?.[detail];
    return texts?.[locale] ?? texts?.[ENGLISH] ?? translated(asWords(detail));
  }

  /** the training and the like */
  const otherName = (kind = "others") =>
    wordFor(t, "m", kind === "others" ? "other" : kind, translated(asWords(kind)));

  function titleOf(line: Line) {
    const { agent, map, slot, weapon, place, team, side, form } = line;
    const other = agent ?? line.with;
    const ability = agentOf(line.speaker)?.abilities.find((one) => one.slot === slot);
    const parts = [
      other && nameIn("agents", other),
      map && nameIn("maps", map),
      ability?.name,
      whatHappens(line),
      weapon && nameIn("weapons", weapon),
      place && placeName(place),
      team && wordOf(team),
      side && wordOf(side),
      form && t("inUltimate"),
    ];
    return parts.filter(Boolean).join(" · ");
  }

  /** the page's word for a team, a side or a place, or else the makers' */
  const wordOf = (word: string) => ownText(t, word) ?? translated(asWords(word));

  /** "a" is a site, the others are words */
  const placeName = (place: string) => (place.length === 1 ? place.toUpperCase() : wordOf(place));

  const finishers = index.lists.find((list) => list.kind === "finishers");
  let combined: Promise<Line[]> | undefined;
  let common: Line[] = [];
  async function prepare(id: string) {
    if (!weapons.has(id)) {
      return;
    }
    // A finisher can be shared by all weapons of its collection.
    if (finishers) {
      combined ??= loadList(version, finishers.id, signal).then((list) => list.effects ?? []);
    }
    const [, lines] = await Promise.all([
      library.want("skins").catch(() => undefined),
      combined?.catch(() => undefined),
    ]);
    common = lines ?? [];
  }

  function skinsOf(id: string) {
    const weapon = weapons.get(id);
    if (!weapon) {
      return [];
    }
    const { compare } = new Intl.Collator(window.CD.lang, { numeric: true });
    const skins = library.lists.skins.value
      .filter((skin) => skin.weapon === weapon)
      .sort((a, b) => Number(b.isStandard) - Number(a.isStandard) || compare(a.name, b.name))
      .map((skin) => ({
        id: skin.id,
        name: skin.name,
        picture: pictureOf(version, skin.picture, 160),
      }));
    return [...skins, { id: UNASSIGNED, name: t("m_other") }];
  }

  return {
    entries: index.lists.map(entryOf),
    prepare,
    skinsOf,
    shared(id) {
      const theme = library.byId.skins.value.get(id)?.theme;
      return theme ? common.filter((line) => line.theme === theme) : [];
    },
    titleOf(moment, list) {
      if (moment.startsWith("slot_")) {
        const slot = moment.slice("slot_".length);
        const ability = agentOf(list?.agent)?.abilities.find((one) => one.slot === slot);
        return ability?.name ?? slot;
      }
      return undefined;
    },
    person: (id) => agentOf(id) && { name: nameIn("agents", id), picture: faceOf(id, 80) },
    read(line, kind, { agent }) {
      if (kind !== "voice") {
        return effectOf(line, t, translated);
      }
      const words = line.text?.[locale] ?? line.text?.[ENGLISH];
      // the abilities are those of who speaks
      const title = words ?? titleOf({ ...line, speaker: line.speaker ?? agent });
      return {
        moment: line.moment ?? "other",
        title: title || t("general"),
        isGeneral: title === "",
        lang,
        about: line.agent ?? line.with ?? line.speaker,
      };
    },
  };
}

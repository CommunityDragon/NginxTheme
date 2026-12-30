// VALORANT's lists: the agents, the announcers, the voices of the maps, and those of the training.
import { createFileLibrary, lookupKey } from "../../../lib/file-library.ts";
import { agentsLocale, agentsPageUrl } from "../../../lib/valorant.ts";
import { pictureOf } from "../../../lib/version-pictures.ts";
import { ownText, wordFor } from "../../../lib/words.ts";
import type { Line, ListedSounds } from "./files.ts";
import type { Entry, NameSources, Names } from "./games.ts";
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
  weapons: Named[];
  themes: Named[];
}

const FILES: (keyof Files)[] = ["agents", "maps", "modes", "weapons", "themes"];

const ENGLISH = "en_us";

export async function loadValorantNames(sources: NameSources): Promise<Names> {
  const { version, index, t, translated, signal } = sources;
  const locale = agentsLocale();
  const library = createFileLibrary<Files>(version, FILES, locale, signal);
  // without one of them its names are the ids
  await Promise.all(FILES.map((file) => library.want(file).catch(() => undefined)));
  const lang = library.lang.value;
  const nameIn = (file: keyof Files, id = "") =>
    library.byId[file].value.get(lookupKey(id))?.name ?? asWords(id);
  const agentOf = (id = "") => library.byId.agents.value.get(lookupKey(id));
  const faceOf = (id = "") => pictureOf(version, agentOf(id)?.portraits.icon ?? null, 80);

  function entryOf(list: ListedSounds): Entry {
    const { id, kind, agent, map, theme, voice } = list;
    const shared = { id, lang, counts: { voice } };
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
        picture: pictureOf(version, preview, 80),
        page: agentsPageUrl(version, "map", map),
      };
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

  return {
    entries: index.lists.map(entryOf),
    person: (id) => agentOf(id) && { name: nameIn("agents", id), picture: faceOf(id) },
    read(line, _kind, { agent }) {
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

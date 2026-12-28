// The banks of sounds that are no champion's: announcers, music, monsters, maps, companions. The game
// has no names for them in any language, so their titles are made of the names of their files.
import { spaced } from "./moments.ts";
import type { SharedBank } from "./service";

/** the groups of banks, in the order of the list */
const BANK_GROUPS = [
  "announcers",
  "music",
  "monsters",
  "maps",
  "modes",
  "interface",
  "companions",
  "wards",
  "tft",
] as const;

export type BankGroup = (typeof BANK_GROUPS)[number];

/** a bank with its title */
export interface TitledBank extends SharedBank {
  title: string;
  /** what the filter looks in, in lower case */
  words: string;
}

/** the maps the file names have by number */
const MAPS: Record<string, string> = {
  1: "Old Summoner's Rift",
  8: "Crystal Scar",
  10: "Twisted Treeline",
  11: "Summoner's Rift",
  12: "Howling Abyss",
  14: "Butcher's Bridge",
  16: "Cosmic Ruins",
  18: "Valoran City Park",
  19: "Substructure 43",
  20: "Crash Site",
  21: "Nexus Blitz",
  22: "TFT",
  30: "Arena",
  33: "Swarm",
  453: "Classic Rift",
};

/** first words that only say which group it is */
const GROUP_WORD = /^(?:announcer|music|mus|npc|env|mode_tft|mode|misc|items_sightward|pet_?)_?/i;
const KIND_WORD = /_(?:vo|sfx)$/i;

/** "NPC_Map11_Atakhan_VO" is "Summoner's Rift · Atakhan" */
export function titleOfBank(name: string) {
  const parts = name.replace(GROUP_WORD, "").replace(KIND_WORD, "").split("_");
  const titles = parts.flatMap((part) => {
    const [, map, rest] = /^map(\d+)(.*)$/i.exec(part) ?? [];
    return map ? [MAPS[map] ?? `Map ${map}`, spaced(rest)] : spaced(part);
  });
  return titles.filter(Boolean).join(" · ") || name;
}

/** the banks by group, each by title, without the groups that have none */
export function banksByGroup(banks: SharedBank[]) {
  const titled = banks
    .map((bank): TitledBank => {
      const title = titleOfBank(bank.name);
      return { ...bank, title, words: `${title} ${bank.id}`.toLowerCase() };
    })
    .sort((a, b) => a.title.localeCompare(b.title, "en", { numeric: true }));
  return BANK_GROUPS.map((group) => ({
    group,
    banks: titled.filter((bank) => bank.group === group),
  })).filter((entry) => entry.banks.length > 0);
}

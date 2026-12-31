// The banks of sounds that are no champion's: announcers, music, monsters, maps, companions. The game
// has names for the companions and the wards; the other titles are made of the names of their files.
import { folded } from "../../../lib/fold.ts";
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
  /** the language of the title; undefined when it is the page's */
  lang?: string;
  /** a companion's or a ward's picture */
  icon?: string;
  /** what the filter looks in, folded (lib/fold) */
  words: string;
}

/** a companion in the game's data: one look of a species, at one of its levels */
export interface Companion {
  name: string;
  speciesName: string;
  /** ".../Tooltip_AkaliDragon_Beatmaker_Tier1.png": the species and the look as the files call them */
  loadoutsIcon: string;
}

/** a ward in the game's data */
export interface Ward {
  id: number;
  name: string;
  wardImagePath: string;
}

/** the game's own names and pictures of banks, by the banks' ids */
export type OfficialNames = Map<string, { title: string; icon: string }>;

/** the groups the game has names for */
const NAMED_GROUPS = ["companions", "wards"];

/** if the game has names for one of the banks */
export const hasOfficialNames = (banks: SharedBank[]) =>
  banks.some(({ group }) => NAMED_GROUPS.includes(group));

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

/** "Pet_Umbra_Band_SFX" is Umbra and Band */
const partsOf = (name: string) => name.replace(GROUP_WORD, "").replace(KIND_WORD, "").split("_");

/** the sets of TFT between two others: "Set5_5" */
const HALF_SET = /(set\d)_5(?=_|$)/i;

/** "NPC_Map11_Atakhan_VO" is "Summoner's Rift · Atakhan" */
export function titleOfBank(name: string) {
  const titles = partsOf(name.replace(HALF_SET, "$1.5")).flatMap((part) => {
    const [, map, rest] = /^map(\d+)(.*)$/i.exec(part) ?? [];
    return map ? [MAPS[map] ?? `Map ${map}`, spaced(rest)] : spaced(part);
  });
  return titles.filter(Boolean).join(" · ") || name;
}

/** what the game calls the companions and the wards of the banks */
export function officialNames(banks: SharedBank[], companions: Companion[], wards: Ward[]) {
  const names: OfficialNames = new Map();
  const byNumber = new Map(wards.map((ward) => [ward.id, ward]));
  const bySpecies = new Map<string, Companion[]>();
  for (const companion of companions) {
    const [species] = fileOf(companion.loadoutsIcon);
    bySpecies.set(species, [...(bySpecies.get(species) ?? []), companion]);
  }

  for (const { id, name, group } of banks) {
    const [species, look = "Base"] = partsOf(name);
    const ward = byNumber.get(Number(/\d+$/.exec(species)?.[0]));
    const kin = bySpecies.get(species.toLowerCase());
    if (group === "wards" && ward) {
      names.set(id, { title: ward.name, icon: ward.wardImagePath });
    } else if (group === "companions" && kin) {
      names.set(id, companionName(kin, look));
    }
  }
  return names;
}

/** "/.../Tooltip_AkaliDragon_Beatmaker_Tier1.png" is akalidragon, beatmaker, tier1.png */
const fileOf = (path: string) =>
  path.toLowerCase().split("/").at(-1)?.replace("tooltip_", "").split("_") ?? [];

/** the name of a look: of the one companion that has it, or of the plain one of several, else the
 *  species with the look as the files call it */
function companionName(kin: Companion[], look: string) {
  const isBase = look.toLowerCase() === "base";
  const alike = kin.filter(({ loadoutsIcon }) => fileOf(loadoutsIcon)[1] === look.toLowerCase());
  const plain = alike.find(({ name }) => alike.every((other) => other.name.includes(name)));
  const { speciesName, loadoutsIcon } = plain ?? alike[0] ?? kin[0];
  return {
    title: plain?.name ?? (isBase ? speciesName : `${speciesName} · ${spaced(look)}`),
    icon: loadoutsIcon,
  };
}

/** the banks by group, each by title, without the groups that have none. `translate` gives a title made of
 *  a file's name in the page's language */
export function banksByGroup(
  banks: SharedBank[],
  official: OfficialNames = new Map(),
  officialLang?: string,
  translate?: (title: string) => string,
) {
  const titled = banks
    .map((bank): TitledBank => {
      const ownTitle = titleOfBank(bank.name);
      const { title = translate?.(ownTitle) ?? ownTitle, icon } = official.get(bank.id) ?? {};
      const ownLang = translate ? undefined : "en";
      const lang = official.has(bank.id) ? officialLang : ownLang;
      return { ...bank, title, lang, icon, words: folded(`${title} ${bank.id}`) };
    })
    .sort((a, b) => a.title.localeCompare(b.title, officialLang, { numeric: true }));
  return BANK_GROUPS.map((group) => ({
    group,
    banks: titled.filter((bank) => bank.group === group),
  })).filter((entry) => entry.banks.length > 0);
}

// Parts of a game worth searching on their own, and examples to start with.
import { SEARCHABLE } from "../../../lib/inside-url.ts";
import { riotLocale } from "../../../lib/localized.ts";

/** the channels with a search index for this game */
export const channelsOf = (game: string) =>
  ["latest", "pbe"].filter((channel) => SEARCHABLE.test(`${game}/${channel}`));

/** TFT comes in fewer languages than League */
const isInTft = (locale: string) => !["", "el_gr", "id_id", "ro_ro"].includes(locale);

/** a game's parts, by their string (in_<name>): words the path must have, "" for everything */
export function placesOf(game: string): Record<string, string> {
  const locale = riotLocale();
  switch (game) {
    case "lol":
      return {
        all: "",
        characters: "game/data/characters",
        text: `game/${locale || "en_us"}/data/menu`,
        client: `rcp-be-lol-game-data/global/${locale || "default"}/`,
        maps: "game/data/maps",
        interface: "game/clientstates",
      };
    case "tft":
      return {
        all: "",
        text: `cdragon/tft/${isInTft(locale) ? locale : "en_us"}`,
        characters: "content/champions/",
        traits: "content/traits/",
        items: "content/item/",
        augments: "content/augment/",
        tacticians: "gamefeatures/tactician_",
        arenas: "gamefeatures/arena_",
      };
    default:
      return { all: "" };
  }
}

/** examples: a name in the visitor's language, a property and an id */
export function examplesOf(game: string) {
  const isChinese = window.CD.lang === "zh-CN";
  return game === "tft"
    ? [isChinese ? "无尽之刃" : "Infinity Edge", "AttackSpeed", "DA_NashorsTooth"]
    : [isChinese ? "九尾妖狐" : "Nine-Tailed Fox", "BaseDamage", "Play_sfx_Ahri"];
}

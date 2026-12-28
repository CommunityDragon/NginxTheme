// Parts of a game worth searching on their own, and examples to start with.
import { riotLocale } from "../../../lib/localized";

/** the patches that can be searched */
export const CHANNELS = ["latest", "pbe"];

/** a game's parts, by their string (in_<name>): words the path must have, "" for everything */
export function placesOf(game: string): Record<string, string> {
  if (game !== "lol") {
    return { all: "" };
  }
  const locale = riotLocale();
  return {
    all: "",
    characters: "game/data/characters",
    text: `game/${locale || "en_us"}/data/menu`,
    client: `rcp-be-lol-game-data/global/${locale || "default"}/`,
    maps: "game/data/maps",
    interface: "game/clientstates",
  };
}

/** examples: a name in the visitor's language, a property and a sound */
export const examples = () => [
  window.CD.lang === "zh-CN" ? "九尾妖狐" : "Nine-Tailed Fox",
  "BaseDamage",
  "Play_sfx_Ahri",
];

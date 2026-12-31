// Parts of a game worth searching on their own, and examples to start with.
import type { Translate } from "../../../lib/dict.ts";
import { SEARCHABLE } from "../../../lib/inside-url.ts";
import { riotLocale } from "../../../lib/localized.ts";
import { cardsLocale } from "../../../lib/runeterra.ts";
import { fightersLocale } from "../../../lib/two-xko.ts";
import { agentsLocale } from "../../../lib/valorant.ts";

/** the channels with a search index for this game */
export const channelsOf = (game: string) =>
  ["latest", "pbe"].filter((channel) => SEARCHABLE.test(`${game}/${channel}`));

/** TFT comes in fewer languages than League */
const isInTft = (locale: string) => !["", "el_gr", "id_id", "ro_ro"].includes(locale);

/** a game's parts, by their string (in_<name>): words the path must have, "" for everything */
export function placesOf(game: string): Record<string, string> {
  switch (game) {
    case "lol": {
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

    case "tft": {
      const locale = riotLocale();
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
    }

    case "val": {
      const locale = agentsLocale();
      return {
        all: "",
        agents: `cdragon/agents/${locale}`,
        skins: `cdragon/skins/${locale}`,
        text: `content/localization/game/${locale.replace("_", "-")}`,
        settings: ".ini",
      };
    }

    case "2xko": {
      const locale = fightersLocale();
      return {
        all: "",
        fighters: `cdragon/fighters/${locale}`,
        skins: `cdragon/skins/${locale}`,
        // the game itself has only the Traditional Chinese
        text: `lion/content/localization/game/${locale === "zh_cn" ? "zh-" : locale.replace("_", "-")}`,
        settings: ".ini",
      };
    }

    case "lor": {
      const locale = cardsLocale();
      return {
        all: "",
        cards: `cdragon/cards/${locale}`,
        adventures: `cdragon/adventures/${locale}`,
        text: `gameplaydata/localizedtext_${locale}`,
        objects: "assets/",
      };
    }
    default:
      return { all: "" };
  }
}

/** examples: a name in the visitor's language, a property and an id */
export function examplesOf(game: string, t: Translate) {
  const isChinese = window.CD.lang === "zh-CN";
  switch (game) {
    case "val":
      return [t("example_val"), "MaxFPS", "Wushu_PrimaryAsset"];
    case "2xko":
      return [t("example_2xko"), "r.VSync", "champ_ahri"];
    case "lor":
      return [t("example_lor"), "isCollectible", "01PZ040"];
    case "tft":
      return [isChinese ? "无尽之刃" : "Infinity Edge", "AttackSpeed", "DA_NashorsTooth"];
    default:
      return [isChinese ? "九尾妖狐" : "Nine-Tailed Fox", "BaseDamage", "Play_sfx_Ahri"];
  }
}

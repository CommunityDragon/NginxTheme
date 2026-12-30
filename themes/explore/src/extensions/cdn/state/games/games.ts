// The games with short links, by the folder that has their versions.
import type { GameFacts } from "./facts.ts";
import { LEAGUE } from "./league.ts";
import { RUNETERRA } from "./runeterra.ts";
import { TACTICS } from "./tft.ts";
import { TWO_XKO } from "./two-xko.ts";
import { VALORANT } from "./valorant.ts";

export const GAMES: Readonly<Record<string, GameFacts>> = {
  lol: LEAGUE,
  tft: TACTICS,
  val: VALORANT,
  "2xko": TWO_XKO,
  lor: RUNETERRA,
};

/** as people call them; the names are the same in every language */
export const GAME_NAMES: Readonly<Record<string, string>> = {
  lol: "League of Legends",
  tft: "Teamfight Tactics",
  val: "VALORANT",
  "2xko": "2XKO",
  lor: "Legends of Runeterra",
};

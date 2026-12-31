// The games that can be searched, by their names in the visitor's language.
import GAME_NAMES from "virtual:cd-games-names";
import { t } from "../../../api";

/** every game that has files here */
export const GAMES = Object.keys(GAME_NAMES);

export const gameName = (game: string) => t(`games.${game}`);

/** "" stands for all of them */
export const gameChoices = (all: string) => [
  { id: "", name: all },
  ...GAMES.map((id) => ({ id, name: gameName(id) })),
];

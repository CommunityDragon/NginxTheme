// A game's popular files. `{set}` in its first group is the newest set_<n> folder of latest/: bars
// before a first fetch, the group left out when there is none
import GAMES from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { type Game, type Groups, usesSets } from "../state/game";
import { PopularIndex } from "./PopularIndex";

/** PopularFiles's props */
export interface PopularFilesProps {
  /** the game's root data; missing before a first fetch (or on the main game's root) */
  data?: Game;
  /** the game */
  game: string;
  CD: CDGlobal;
}

/** a game's popular files, `{set}` read from latest/'s newest set folder */
export const PopularFiles: FunctionComponent<PopularFilesProps> = ({ data, game, CD }) => {
  const groups: Groups = GAMES[game].popular;
  if (!usesSets(game)) return <PopularIndex CD={CD} game={game} groups={groups} />;
  if (!data) return <PopularIndex CD={CD} game={game} groups={groups} firstPending />;
  const latestSet = data.f
    .map((name) => /^set_(\d+)$/.exec(name))
    .filter((match) => match)
    .sort((a, b) => +(b as string[])[1] - +(a as string[])[1])[0];
  return (
    <PopularIndex
      CD={CD}
      game={game}
      groups={
        latestSet
          ? groups.map(
              ([heading, links]) =>
                [
                  heading,
                  links.map(([path, label]) =>
                    label
                      ? [path.replace("{set}", latestSet[0]), label]
                      : [path.replace("{set}", latestSet[0])],
                  ),
                ] as Groups[number],
            )
          : groups.slice(1)
      }
      headingValues={{ n: latestSet ? latestSet[1] : "" }}
    />
  );
};

if (import.meta.env.MODE === "development") PopularFiles.displayName = "PopularFiles";

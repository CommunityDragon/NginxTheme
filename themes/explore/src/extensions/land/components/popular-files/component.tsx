// A game's popular files. `{set}` in its first group is the newest set_<n> folder of latest/: bars
// before a first fetch, the group left out when there is none
import GAMES from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { type Game, type Groups, sets } from "../../state/game";
import { PopularIndex } from "../popular-index";

export interface Props {
  /** the game's root data; missing before a first fetch (or on the main game's root) */
  data?: Game;
  /** the game */
  game: string;
  CD: CDGlobal;
}

export const PopularFiles: FunctionComponent<Props> = ({ data: x, game: gm, CD }) => {
  const groups: Groups = GAMES[gm].popular;
  if (!sets(gm)) return <PopularIndex CD={CD} game={gm} groups={groups} />;
  if (!x) return <PopularIndex CD={CD} game={gm} groups={groups} firstPending />;
  const set = x.f
    .map((n) => /^set_(\d+)$/.exec(n))
    .filter((m) => m)
    .sort((a, b) => +(b as string[])[1] - +(a as string[])[1])[0];
  return (
    <PopularIndex
      CD={CD}
      game={gm}
      groups={
        set
          ? groups.map(
              ([h, l]) =>
                [
                  h,
                  l.map(([p, n]) =>
                    n ? [p.replace("{set}", set[0]), n] : [p.replace("{set}", set[0])],
                  ),
                ] as Groups[number],
            )
          : groups.slice(1)
      }
      vars={{ n: set ? set[1] : "" }}
    />
  );
};

if (import.meta.env.MODE === "development") PopularFiles.displayName = "PopularFiles";

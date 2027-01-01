// A game's popular files. `{set}` in its first group is the newest set_<n> folder of latest/: bars
// until its folders are read, the group left out when there is none
import GAMES from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { type Groups, usesSets } from "../state/game";
import { PopularIndex } from "./PopularIndex";

/** PopularFiles's props */
export interface PopularFilesProps {
  /** the folders of latest/, missing until they are read */
  inLatest?: string[];
  /** the game */
  game: string;
  CD: CDGlobal;
}

/** a game's popular files, `{set}` read from latest/'s newest set folder */
export const PopularFiles: FunctionComponent<PopularFilesProps> = ({ inLatest, game, CD }) => {
  const groups: Groups = GAMES[game].popular;
  if (!usesSets(game)) {
    return <PopularIndex CD={CD} game={game} groups={groups} />;
  }
  if (!inLatest) {
    return <PopularIndex CD={CD} game={game} groups={groups} firstPending />;
  }

  const latestSet = newestSet(inLatest);
  return (
    <PopularIndex
      CD={CD}
      game={game}
      groups={latestSet ? withSet(groups, latestSet[0]) : groups.slice(1)}
      headingValues={{ n: latestSet ? latestSet[1] : "" }}
    />
  );
};

if (import.meta.env.MODE === "development") {
  PopularFiles.displayName = "PopularFiles";
}

/** the newest set_<n> folder among these names: its match ([name, n]), if any */
function newestSet(folderNames: string[]): RegExpExecArray | undefined {
  const sets = folderNames
    .map((name) => /^set_(\d+)$/.exec(name))
    .filter((match): match is RegExpExecArray => match !== null);
  return sets.sort((set, other) => Number(other[1]) - Number(set[1]))[0];
}

/** the groups with `{set}` in their paths filled in */
function withSet(groups: Groups, setName: string) {
  return groups.map(
    ([heading, links]) =>
      [
        heading,
        links.map(([path, label]) =>
          label ? [path.replace("{set}", setName), label] : [path.replace("{set}", setName)],
        ),
      ] as Groups[number],
  );
}

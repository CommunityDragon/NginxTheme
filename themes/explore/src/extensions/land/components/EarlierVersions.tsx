// A game's earlier major versions, each folded into one row that opens on its folders. The main game's are its
// seasons, one a year
import { MAIN } from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { t, tn } from "../../../api";
import type { Folder } from "../state/digest";
import { SpriteIcon } from "./SpriteIcon";

/** EarlierVersions's props */
export interface EarlierVersionsProps {
  /** the game */
  game: string;
  /** major version -> its folders, newest first */
  majors: Map<number, Folder[]>;
  CD: CDGlobal;
}

/** the year of a season of the main game is its major version plus this */
const SEASON_YEAR_OFFSET = 2010;

/** the earlier major versions, a folded row each */
export const EarlierVersions: FunctionComponent<EarlierVersionsProps> = ({ game, majors, CD }) => {
  const isMain = game === MAIN;
  return (
    <>
      <h3 class="timeline-title">{t(isMain ? "land.earlier" : "land.earlierV")}</h3>
      <ol class="timeline">
        {[...majors].map(([major, folders]) => (
          <li key={major}>
            <details>
              <summary>
                {isMain ? <b>{major + SEASON_YEAR_OFFSET}</b> : <b class="num">{major}.x</b>}
                {isMain && (
                  <span class="timeline__season">{CD.format(t("land.season"), { n: major })}</span>
                )}
                <span class="timeline__range num">{rangeOf(folders)}</span>
                <span class="timeline__count">{tn("land.patches", folders.length)}</span>
                <SpriteIcon name="down" class="i timeline__chevron" />
              </summary>
              <div class="timeline__patches">
                {folders.map(([folder]) => (
                  <a class="num" href={`/${game}/${folder}/`} key={folder}>
                    {folder}
                  </a>
                ))}
              </div>
            </details>
          </li>
        ))}
      </ol>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  EarlierVersions.displayName = "EarlierVersions";
}

/** "18.1 – 18.7" */
function rangeOf(folders: Folder[]) {
  const [[newest]] = folders;
  const [oldest] = folders[folders.length - 1];
  return newest === oldest ? newest : `${oldest} – ${newest}`;
}

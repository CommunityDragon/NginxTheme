// Another game's earlier major versions, each folded into one row that opens on its folders
import type { FunctionComponent } from "preact";
import { t, tn } from "../../../core/i18n";
import { SpriteIcon } from "./SpriteIcon";

/** EarlierVersions's props */
export interface EarlierVersionsProps {
  /** the game */
  game: string;
  /** major version -> its folders, newest first: [name, published at] */
  majors: Map<number, [string, number][]>;
}

/** another game's earlier major versions, a folded row each */
export const EarlierVersions: FunctionComponent<EarlierVersionsProps> = ({ game, majors }) => (
  <>
    <h3>{t("land.earlierV")}</h3>
    <ol class="timeline">
      {[...majors].map(([major, folders]) => (
        <li key={major}>
          <details>
            <summary>
              <b class="num">{major}.x</b>
              <span class="timeline__range num">
                {folders.length > 1
                  ? `${folders[folders.length - 1][0]} – ${folders[0][0]}`
                  : folders[0][0]}
              </span>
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

if (import.meta.env.MODE === "development") {
  EarlierVersions.displayName = "EarlierVersions";
}

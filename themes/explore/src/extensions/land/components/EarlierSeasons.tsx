// The main game's earlier seasons, each folded into one row that opens on its patches
import { MAIN } from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { t, tn } from "../../../core/i18n";
import { SpriteIcon } from "./SpriteIcon";

/** EarlierSeasons's props */
export interface EarlierSeasonsProps {
  /** season (major version) -> its patch folders, newest first: [name, shipped at] */
  seasons: Map<number, [string, number][]>;
  CD: CDGlobal;
}

/** the main game's earlier seasons, a folded row each */
export const EarlierSeasons: FunctionComponent<EarlierSeasonsProps> = ({ seasons, CD }) => (
  <>
    <h3>{t("land.earlier")}</h3>
    <ol class="timeline">
      {[...seasons].map(([season, folders]) => (
        <li key={season}>
          <details>
            <summary>
              <b>{season + 2010}</b>
              <span class="timeline__season">{CD.format(t("land.season"), { n: season })}</span>
              <span class="timeline__range num">
                {folders[folders.length - 1][0]} – {folders[0][0]}
              </span>
              <span class="timeline__count">{tn("land.patches", folders.length)}</span>
              <SpriteIcon name="down" class="i timeline__chevron" />
            </summary>
            <div class="timeline__patches">
              {folders.map(([folder]) => (
                <a class="num" href={`/${MAIN}/${folder}/`} key={folder}>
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
  EarlierSeasons.displayName = "EarlierSeasons";
}

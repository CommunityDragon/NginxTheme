// The main game's earlier seasons, each folded into one row that opens on its patches
import { MAIN } from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { t, tn } from "../../../../core/i18n";
import { SpriteIcon } from "../sprite-icon";

export interface Props {
  /** season (major version) -> its patch folders, newest first: [name, shipped at] */
  seasons: Map<number, [string, number][]>;
  CD: CDGlobal;
}

export const EarlierSeasons: FunctionComponent<Props> = ({ seasons, CD }) => (
  <>
    <h3>{t("land.earlier")}</h3>
    <ol class="timeline">
      {[...seasons].map(([m, es]) => (
        <li key={m}>
          <details>
            <summary>
              <b>{m + 2010}</b>
              <span class="sn">{CD.format(t("land.season"), { n: m })}</span>
              <span class="timeline__range num">
                {es[es.length - 1][0]} – {es[0][0]}
              </span>
              <span class="nn">{tn("land.patches", es.length)}</span>
              <SpriteIcon name="down" class="i timeline__chevron" />
            </summary>
            <div class="timeline__patches">
              {es.map(([v]) => (
                <a class="num" href={`/${MAIN}/${v}/`} key={v}>
                  {v}
                </a>
              ))}
            </div>
          </details>
        </li>
      ))}
    </ol>
  </>
);

if (import.meta.env.MODE === "development") EarlierSeasons.displayName = "EarlierSeasons";

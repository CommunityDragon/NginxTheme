// Another game's earlier major versions, each folded into one row that opens on its folders
import type { FunctionComponent } from "preact";
import { t, tn } from "../../../../core/i18n";
import { SpriteIcon } from "../sprite-icon";

export interface Props {
  /** the game */
  game: string;
  /** major version -> its folders, newest first: [name, published at] */
  majors: Map<number, [string, number][]>;
}

export const EarlierVersions: FunctionComponent<Props> = ({ game: gm, majors }) => (
  <>
    <h3>{t("land.earlierV")}</h3>
    <ol class="timeline">
      {[...majors].map(([m, es]) => (
        <li key={m}>
          <details>
            <summary>
              <b class="num">{m}.x</b>
              <span class="timeline__range num">
                {es.length > 1 ? `${es[es.length - 1][0]} – ${es[0][0]}` : es[0][0]}
              </span>
              <span class="nn">{tn("land.patches", es.length)}</span>
              <SpriteIcon name="down" class="i timeline__chevron" />
            </summary>
            <div class="timeline__patches">
              {es.map(([v]) => (
                <a class="num" href={`/${gm}/${v}/`} key={v}>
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

if (import.meta.env.MODE === "development") EarlierVersions.displayName = "EarlierVersions";

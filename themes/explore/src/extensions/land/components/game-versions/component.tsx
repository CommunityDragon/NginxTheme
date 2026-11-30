// The root of a game other than the main one (/tft/, /val/, ...), left: its export folders
import GAMES from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { t } from "../../../../core/i18n";
import type { Game } from "../../state/game";
import { bars, when } from "../../state/util";
import { shape, shapeGuess } from "../../state/version-shape";
import { EarlierVersions } from "../earlier-versions";
import { PlaceholderBar } from "../placeholder-bar";
import { SpriteIcon } from "../sprite-icon";
import { TimelinePlaceholder } from "../timeline-placeholder";

export interface Props {
  /** the game's root data; missing before a first fetch: placeholders in its last shape */
  data?: Game;
  /** the game */
  game: string;
  CD: CDGlobal;
}

export const GameVersions: FunctionComponent<Props> = ({ data: x, game: gm, CD }) => {
  const [n, g] = x ? [0, 0] : shapeGuess(CD, gm);
  const s = x && shape(x);
  return (
    <section class="homegrid__main pick" aria-busy={!x} aria-labelledby="pk">
      <header>
        <h2 id="pk">{t("land.versions")}</h2>
        <a class="pick__json" href={`/json/${gm}/`}>
          <SpriteIcon name="json" class="i sm" />
          JSON
        </a>
      </header>
      {x && !x.p.length && <p class="last-check">{t("land.noExport")}</p>}
      {/* narrow tiles while every name fits; before a fetch, unless its names end in a build */}
      <div
        class={
          (s ? s.tiles.every(([v]) => v.length <= 7) : !GAMES[gm].buildPattern)
            ? "tiles wide lean"
            : "tiles wide"
        }
      >
        {s
          ? s.tiles.map(([v, ts]) => (
              <a class={v === s.lv ? "tile tile--live" : "tile"} href={`/${gm}/${v}/`} key={v}>
                <b class="num">{v}</b>
                <span>
                  {s.nd.has(v)
                    ? t("land.noDate")
                    : v === s.pb
                      ? `PBE · ${when(ts, CD.lang)}`
                      : when(ts, CD.lang)}
                </span>
              </a>
            ))
          : bars(n, (i) => (
              <span class="tile is-placeholder" key={i}>
                <b>
                  <PlaceholderBar />
                </b>
                <span>
                  <PlaceholderBar />
                </span>
              </span>
            ))}
      </div>
      {s
        ? s.by.size > 0 && <EarlierVersions game={gm} majors={s.by} />
        : g > 0 && (
            <>
              <h3>{t("land.earlierV")}</h3>
              <TimelinePlaceholder rows={g} />
            </>
          )}
    </section>
  );
};

if (import.meta.env.MODE === "development") GameVersions.displayName = "GameVersions";

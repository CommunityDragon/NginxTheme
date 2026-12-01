// The root of a game other than the main one (/tft/, /val/, ...), left: its export folders
import GAMES from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
import { when } from "../state/format";
import type { Game } from "../state/game";
import { bars } from "../state/placeholders";
import { shape, shapeGuess } from "../state/version-shape";
import { EarlierVersions } from "./EarlierVersions";
import { PlaceholderBar } from "./PlaceholderBar";
import { SpriteIcon } from "./SpriteIcon";
import { TimelinePlaceholder } from "./TimelinePlaceholder";

/** GameVersions's props */
export interface GameVersionsProps {
  /** the game's root data; missing before a first fetch: placeholders in its last shape */
  data?: Game;
  /** the game */
  game: string;
  CD: CDGlobal;
}

/** another game's root, left: its export folders as tiles and folded rows */
export const GameVersions: FunctionComponent<GameVersionsProps> = ({ data, game, CD }) => {
  const [tileCount, rowCount] = data ? [0, 0] : shapeGuess(CD, game);
  const layout = data && shape(data);
  return (
    <section class="homegrid__main pick" aria-busy={!data} aria-labelledby="pk">
      <header>
        <h2 id="pk">{t("land.versions")}</h2>
        <a class="pick__json" href={`/json/${game}/`}>
          <SpriteIcon name="json" class="i sm" />
          JSON
        </a>
      </header>
      {data && !data.p.length && <p class="last-check">{t("land.noExport")}</p>}
      {/* narrow tiles while every name fits; before a fetch, unless its names end in a build */}
      <div
        class={
          (
            layout
              ? layout.tiles.every(([folder]) => folder.length <= 7)
              : !GAMES[game].buildPattern
          )
            ? "tiles wide lean"
            : "tiles wide"
        }
      >
        {layout
          ? layout.tiles.map(([folder, time]) => (
              <a
                class={folder === layout.liveFolder ? "tile tile--live" : "tile"}
                href={`/${game}/${folder}/`}
                key={folder}
              >
                <b class="num">{folder}</b>
                <span>
                  {layout.undated.has(folder)
                    ? t("land.noDate")
                    : folder === layout.pbeFolder
                      ? `PBE · ${when(time, CD.lang)}`
                      : when(time, CD.lang)}
                </span>
              </a>
            ))
          : bars(tileCount, (i) => (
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
      {layout
        ? layout.folded.size > 0 && <EarlierVersions game={game} majors={layout.folded} />
        : rowCount > 0 && (
            <>
              <h3>{t("land.earlierV")}</h3>
              <TimelinePlaceholder rows={rowCount} />
            </>
          )}
    </section>
  );
};

if (import.meta.env.MODE === "development") GameVersions.displayName = "GameVersions";

// The root of a game other than the main one (/tft/, /val/, ...), left: its export folders
import GAMES from "virtual:cd-games-land";
import type { FunctionComponent } from "preact";
import { t } from "../../../api";
import { serviceUrl } from "../../../lib/service-url";
import type { Folder } from "../state/digest";
import { when } from "../state/format";
import type { Game } from "../state/game";
import { bars } from "../state/placeholders";
import { type Layout, shape, shapeGuess } from "../state/version-shape";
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

/** a folder name this long or shorter fits a narrow tile */
const LEAN_NAME_MAX = 7;

/** another game's root, left: its export folders as tiles and folded rows */
export const GameVersions: FunctionComponent<GameVersionsProps> = ({ data, game, CD }) => (
  <section class="homegrid__main pick" aria-busy={!data} aria-labelledby="pk">
    <header>
      <h2 id="pk">{t("land.versions")}</h2>
      <a class="pick__json" href={serviceUrl("json", `/${game}/`)}>
        <SpriteIcon name="json" class="i sm" />
        JSON
      </a>
    </header>
    {data ? (
      <Versions data={data} game={game} lang={CD.lang} />
    ) : (
      <VersionsPlaceholder game={game} CD={CD} />
    )}
  </section>
);

if (import.meta.env.MODE === "development") {
  GameVersions.displayName = "GameVersions";
}

/** Versions's props */
interface VersionsProps {
  data: Game;
  game: string;
  /** the page's language */
  lang: string;
}

/** the folders as tiles, under them each earlier major version folded into a row */
function Versions({ data, game, lang }: VersionsProps) {
  const layout = shape(data);
  // narrow tiles while every name fits
  const isLean = layout.tiles.every(([folder]) => folder.length <= LEAN_NAME_MAX);
  return (
    <>
      {data.p.length === 0 && <p class="last-check">{t("land.noExport")}</p>}
      <div class={isLean ? "tiles wide lean" : "tiles wide"}>
        {layout.tiles.map(([folder, time]) => (
          <a
            class={folder === layout.liveFolder ? "tile tile--live" : "tile"}
            href={`/${game}/${folder}/`}
            key={folder}
          >
            <b class="num">{folder}</b>
            <span>{tileDate(layout, [folder, time], lang)}</span>
          </a>
        ))}
      </div>
      {layout.folded.size > 0 && <EarlierVersions game={game} majors={layout.folded} />}
    </>
  );
}

/** when the folder came out: none for a backfill, marked for pbe/'s */
function tileDate(layout: Layout, [folder, time]: Folder, lang: string) {
  if (layout.undated.has(folder)) {
    return t("land.noDate");
  }
  if (folder === layout.pbeFolder) {
    return `PBE · ${when(time, lang)}`;
  }
  return when(time, lang);
}

/** VersionsPlaceholder's props */
interface VersionsPlaceholderProps {
  game: string;
  CD: CDGlobal;
}

/** before a first fetch: placeholders in the game's last shape */
function VersionsPlaceholder({ game, CD }: VersionsPlaceholderProps) {
  const [tileCount, rowCount] = shapeGuess(CD, game);
  // narrow tiles, unless its names end in a build
  const isLean = !GAMES[game].buildPattern;
  return (
    <>
      <div class={isLean ? "tiles wide lean" : "tiles wide"}>
        {bars(tileCount, (i) => (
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
      {rowCount > 0 && (
        <>
          <h3>{t("land.earlierV")}</h3>
          <TimelinePlaceholder rows={rowCount} />
        </>
      )}
    </>
  );
}

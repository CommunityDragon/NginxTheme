// The newest update as a spotlight on its game's art: its counts as ghost text while they load
import type { FunctionComponent } from "preact";
import { t, tn } from "../../../core/i18n";
import type { ExportStats } from "../state/digest";
import { ghostExport, size, took } from "../state/export-stats";
import type { FeedItem } from "../state/feed-items";
import { ago, formatNumber, gameArt, gameColor, gameName, shortGameName } from "../state/format";
import { GhostText } from "./GhostText";
import { NewChampions } from "./NewChampions";

/** Spotlight's props */
export interface SpotlightProps {
  /** the update */
  item: FeedItem;
  /** the page's language */
  lang: string;
  /** the digest has no home data yet: its export's counts are still to come */
  wait?: boolean;
}

/** the newest update on its game's art */
export const Spotlight: FunctionComponent<SpotlightProps> = ({ item, lang, wait }) => {
  const art = gameArt(item.game);
  const pending = !item.stats?.files && wait && item.isLive;
  const stats = pending ? ghostExport(item.game) : item.stats;

  return (
    <a class="spotlight" href={item.href} style={gameColor(item.game)} data-g={item.game}>
      {art && <img class="art" src={art} alt="" />}
      <div>
        <SpotlightLabel item={item} lang={lang} />
        <h3>{t("land.spHead", { g: shortGameName(item.game), t: item.title })}</h3>
        <p>{item.meta}</p>
        {stats?.files ? (
          // keyed, so the real stats replace the ghost ones (and fade in) rather than fill them
          <SpotlightStats
            stats={stats}
            files={stats.files}
            lang={lang}
            pending={pending}
            key={pending ? "pend" : "st"}
          />
        ) : (
          item.champions !== undefined &&
          item.champions[0].length > 0 && (
            <NewChampions champions={item.champions[0]} channel={item.champions[1]} />
          )
        )}
      </div>
      <span class="spotlight__open">{t("land.spOpen")} →</span>
    </a>
  );
};

if (import.meta.env.MODE === "development") {
  Spotlight.displayName = "Spotlight";
}

/** SpotlightLabel's props */
interface SpotlightLabelProps {
  item: FeedItem;
  lang: string;
}

/** "Latest · game · when" on one line: the game's name (also in the heading) gives way first,
 *  with an ellipsis */
function SpotlightLabel({ item, lang }: SpotlightLabelProps) {
  return (
    <div class="spotlight__label">
      <i />
      <span>{t("land.spLatest")}&nbsp;·&nbsp;</span>
      <span class="spotlight__game">{gameName(item.game)}</span>
      <span>&nbsp;·&nbsp;{ago(item.time, lang)}</span>
    </div>
  );
}

/** SpotlightStats's props */
interface SpotlightStatsProps {
  stats: ExportStats;
  /** its file count, known to be there */
  files: number;
  lang: string;
  /** the counts are ghost ones until the export's come */
  pending?: boolean;
}

/** the export's counts: files, bytes, images and how long it took */
function SpotlightStats({ stats, files, lang, pending }: SpotlightStatsProps) {
  const ghostly = (text: string) => (pending ? <GhostText>{text}</GhostText> : text);
  return (
    <div class={pending ? "spotlight__stats is-pending" : "spotlight__stats"}>
      <div>
        <b>{ghostly(formatNumber(files, lang))}</b>
        {ghostly(tn("land.spFilesN", files))}
      </div>
      {stats.bytes !== undefined && stats.bytes > 0 && (
        <div>
          <b>{ghostly(size(stats.bytes, lang))}</b>
          {ghostly(t("land.spBytes"))}
        </div>
      )}
      <div>
        <b>{ghostly(formatNumber(stats.images || 0, lang))}</b>
        {ghostly(tn("land.spImagesN", stats.images || 0))}
      </div>
      {stats.took && (
        <div>
          <b>{ghostly(took(stats.took, lang))}</b>
          {ghostly(t("land.spTook"))}
        </div>
      )}
    </div>
  );
}

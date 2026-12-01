// The newest update as a spotlight on its game's art: its counts as ghost text while they load
import type { FunctionComponent } from "preact";
import { t, tn } from "../../../core/i18n";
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
  const ghostly = (text: string) => (pending ? <GhostText>{text}</GhostText> : text);
  return (
    <a class="spotlight" href={item.href} style={gameColor(item.game)} data-g={item.game}>
      {art && <img class="art" src={art} alt="" />}
      <div>
        {/* one line: the game's name (also in the heading) gives way first, with an ellipsis */}
        <div class="spotlight__label">
          <i />
          <span>{t("land.spLatest")}&nbsp;·&nbsp;</span>
          <span class="spotlight__game">{gameName(item.game)}</span>
          <span>&nbsp;·&nbsp;{ago(item.time, lang)}</span>
        </div>
        <h3>{t("land.spHead", { g: shortGameName(item.game), t: item.title })}</h3>
        <p>{item.meta}</p>
        {stats?.files ? (
          // keyed, so the real stats replace the ghost ones (and fade in) rather than fill them
          <div
            class={pending ? "spotlight__stats is-pending" : "spotlight__stats"}
            key={pending ? "pend" : "st"}
          >
            <div>
              <b>{ghostly(formatNumber(stats.files, lang))}</b>
              {ghostly(tn("land.spFilesN", stats.files))}
            </div>
            {!!stats.bytes && (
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
        ) : (
          !!item.champions?.[0].length && (
            <NewChampions champions={item.champions[0]} channel={item.champions[1]} />
          )
        )}
      </div>
      <span class="spotlight__open">{t("land.spOpen")} →</span>
    </a>
  );
};

if (import.meta.env.MODE === "development") Spotlight.displayName = "Spotlight";

// The newest update as a spotlight on its game's art: its counts as ghost text while they load
import type { FunctionComponent } from "preact";
import { t, tn } from "../../../../core/i18n";
import { ghostExport, size, took } from "../../state/export-stats";
import type { FeedItem } from "../../state/feed-items";
import { ago, formatNumber, gameArt, gameColor, gameName, shortGameName } from "../../state/format";
import { GhostText } from "../ghost-text";
import { NewChampions } from "../new-champions";

/** Spotlight's props */
export interface Props {
  /** the update */
  item: FeedItem;
  /** the page's language */
  lang: string;
  /** the digest has no home data yet: its export's counts are still to come */
  wait?: boolean;
}

/** the newest update on its game's art */
export const Spotlight: FunctionComponent<Props> = ({ item, lang, wait }) => {
  const art = gameArt(item.k);
  const g = !item.e?.f && wait && item.lv;
  const stats = g ? ghostExport(item.k) : item.e;
  const ghostly = (text: string) => (g ? <GhostText>{text}</GhostText> : text);
  return (
    <a class="sp" href={item.href} style={gameColor(item.k)} data-g={item.k}>
      {art && <img class="art" src={art} alt="" />}
      <div>
        {/* one line: the game's name (also in the heading) gives way first, with an ellipsis */}
        <div class="k">
          <i />
          <span>{t("land.spLatest")}&nbsp;·&nbsp;</span>
          <span class="spotlight__game">{gameName(item.k)}</span>
          <span>&nbsp;·&nbsp;{ago(item.ts, lang)}</span>
        </div>
        <h3>{t("land.spHead", { g: shortGameName(item.k), t: item.t })}</h3>
        <p>{item.s}</p>
        {stats?.f ? (
          // keyed, so the real stats replace the ghost ones (and fade in) rather than fill them
          <div
            class={g ? "spotlight__stats is-pending" : "spotlight__stats"}
            key={g ? "pend" : "st"}
          >
            <div>
              <b>{ghostly(formatNumber(stats.f, lang))}</b>
              {ghostly(tn("land.spFilesN", stats.f))}
            </div>
            {!!stats.b && (
              <div>
                <b>{ghostly(size(stats.b, lang))}</b>
                {ghostly(t("land.spBytes"))}
              </div>
            )}
            <div>
              <b>{ghostly(formatNumber(stats.i || 0, lang))}</b>
              {ghostly(tn("land.spImagesN", stats.i || 0))}
            </div>
            {stats.d && (
              <div>
                <b>{ghostly(took(stats.d, lang))}</b>
                {ghostly(t("land.spTook"))}
              </div>
            )}
          </div>
        ) : (
          !!item.hl?.[0].length && <NewChampions champions={item.hl[0]} channel={item.hl[1]} />
        )}
      </div>
      <span class="go">{t("land.spOpen")} →</span>
    </a>
  );
};

if (import.meta.env.MODE === "development") Spotlight.displayName = "Spotlight";

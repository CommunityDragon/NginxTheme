// The newest update as a spotlight on its game's art: its counts as ghost text while they load
import type { FunctionComponent } from "preact";
import { t, tn } from "../../../../core/i18n";
import { ghostEx, size, took } from "../../state/export-stats";
import type { FeedItem } from "../../state/feed-items";
import { ago, art, gc, name, num, short } from "../../state/format";
import { GhostText } from "../ghost-text";
import { NewChampions } from "../new-champions";

export interface Props {
  /** the update */
  item: FeedItem;
  /** the page's language */
  lang: string;
  /** the digest has no home data yet: its export's counts are still to come */
  wait?: boolean;
}

export const Spotlight: FunctionComponent<Props> = ({ item: x, lang: l, wait }) => {
  const img = art(x.k);
  const g = !x.e?.f && wait && x.lv;
  const e = g ? ghostEx(x.k) : x.e;
  const w = (s: string) => (g ? <GhostText>{s}</GhostText> : s);
  return (
    <a class="sp" href={x.href} style={gc(x.k)} data-g={x.k}>
      {img && <img class="art" src={img} alt="" />}
      <div>
        {/* one line: the game's name (also in the heading) gives way first, with an ellipsis */}
        <div class="k">
          <i />
          <span>{t("land.spLatest")}&nbsp;·&nbsp;</span>
          <span class="spotlight__game">{name(x.k)}</span>
          <span>&nbsp;·&nbsp;{ago(x.ts, l)}</span>
        </div>
        <h3>{t("land.spHead", { g: short(x.k), t: x.t })}</h3>
        <p>{x.s}</p>
        {e?.f ? (
          // keyed, so the real stats replace the ghost ones (and fade in) rather than fill them
          <div
            class={g ? "spotlight__stats is-pending" : "spotlight__stats"}
            key={g ? "pend" : "st"}
          >
            <div>
              <b>{w(num(e.f, l))}</b>
              {w(tn("land.spFilesN", e.f))}
            </div>
            {!!e.b && (
              <div>
                <b>{w(size(e.b, l))}</b>
                {w(t("land.spBytes"))}
              </div>
            )}
            <div>
              <b>{w(num(e.i || 0, l))}</b>
              {w(tn("land.spImagesN", e.i || 0))}
            </div>
            {e.d && (
              <div>
                <b>{w(took(e.d, l))}</b>
                {w(t("land.spTook"))}
              </div>
            )}
          </div>
        ) : (
          !!x.hl?.[0].length && <NewChampions champions={x.hl[0]} channel={x.hl[1]} />
        )}
      </div>
      <span class="go">{t("land.spOpen")} →</span>
    </a>
  );
};

if (import.meta.env.MODE === "development") Spotlight.displayName = "Spotlight";

/* ---------- placeholders while the digest loads: the same boxes, so nothing moves when it lands ---------- */
import GAMES, { MAIN, OTHER } from "virtual:cd-games-land";
import { t, tn } from "../../../core/i18n";
import {
  DAY,
  date,
  days,
  name,
  part,
  pmOk,
  pmx,
  S,
  short,
  span,
  W,
} from "./fmt";
import { KEEP } from "./model";
import { ghost } from "./spot";

const bar = (w: number) => <span class="skl" style={`width:${w}%`} />;
/** what each game's row says before home's data, as ghost words: today's version lengths
 *  (home.ghost.version) */
const nv = (k: string) => GAMES[k].v || "8.8";
/** each row as the real one reads today (the main game's estimate first, the others with one patch
 *  and no estimate yet), its words as ghosts, so a title, sentence or end wraps where the real one
 *  will */
export const NextSk = ({ l }: { l: string }) => {
  const now = Date.now();
  return (
    <div class="np sk" aria-hidden="true">
      {[MAIN, ...OTHER].map((k, i) => {
        const n = nv(k);
        const v = <span class="v">{i ? n : `${n} → ${n}`}</span>;
        return (
          <div class="pr" key={k}>
            <em />
            <div>
              <div class="pt">
                <b>{ghost(name(k))}</b>
                <span class="cd">
                  {ghost(
                    i ? (
                      t("land.noEst")
                    ) : (
                      <>
                        {part(88, "day", l)} {part(88, "hour", l)}
                      </>
                    ),
                  )}
                </span>
              </div>
              <p>
                {ghost(
                  i ? (
                    <>
                      {v} {t("land.npOne", { t: span(0.9, l), g: short(k) })}
                    </>
                  ) : (
                    <>
                      {v}{" "}
                      {pmOk()
                        ? pmx(
                            t("land.npExpPm", {
                              d: date(now + 12 * DAY, l, W),
                              pm: days(1.2, l),
                            }),
                          )
                        : t("land.npExp", {
                            d: date(now + 12 * DAY, l, W),
                          })}{" "}
                      · {t("land.npEvery", { n: days(14, l) })}
                    </>
                  ),
                )}
              </p>
              <div class="track" />
              <div class="ends">
                <span>{ghost(`${n} · ${date(now - 2 * DAY, l, S)}`)}</span>
                {!i && <span>{ghost("88%")}</span>}
                <span>
                  {ghost(
                    `${n} · ${i ? t("land.npUnknown") : date(now + 12 * DAY, l, S)}`,
                  )}
                </span>
              </div>
            </div>
          </div>
        );
      })}
      {/* the note is the same sentence either way, so it is there already (and wraps as it will) */}
      <p class="how">{tn("land.npHow", KEEP)}</p>
    </div>
  );
};
/** the feed's usual shape (what it shows before "more": five days, eight updates): a day line (0)
 *  above one or two updates, each a title bar's width and whether its subline wraps (home.css says
 *  where): an update's with file counts (l) does on a phone and in the two columns, a shipped
 *  patch's (m) on a small phone and in the narrower two columns */
const FEED_SK: [number, ("l" | "m")?][] = [
  [0],
  [62, "l"],
  [0],
  [48, "l"],
  [56, "l"],
  [0],
  [70],
  [54],
  [0],
  [66, "m"],
  [0],
  [44, "m"],
  [58, "m"],
];
export const FeedSk = () => (
  <div class="sk" aria-hidden="true">
    <div class="sp" />
    <div class="tl">
      {FEED_SK.map(([w, wrap], i) =>
        w ? (
          <div class="fi" key={i}>
            <time>{bar(80)}</time>
            <i class="nd" />
            <span class="fb">
              {bar(w)}
              {bar(w - 18)}
              {wrap && (
                <span class={`skl ${wrap}`} style={`width:${w - 30}%`} />
              )}
            </span>
          </div>
        ) : (
          <div class="fi day" key={i}>
            <span />
            <i class="nd" />
            <span>{bar(16)}</span>
          </div>
        ),
      )}
    </div>
    <span class="more" />
  </div>
);

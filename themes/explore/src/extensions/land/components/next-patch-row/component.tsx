// One game's next-patch row: a countdown and a track from its patch to the estimate, or why there
// is no estimate yet
import type { ComponentChildren, FunctionComponent } from "preact";
import { t } from "../../../../core/i18n";
import {
  DAY_MS,
  date,
  days,
  gameBadge,
  gameColor,
  gameName,
  hasPlusMinus,
  keepPlusMinus,
  SHORT_DATE,
  shortGameName,
  span,
  WEEKDAY_DATE,
} from "../../state/format";
import type { PatchEstimate } from "../../state/next-patch";
import { CountdownPart } from "../countdown-part";

/** NextPatchRow's props */
export interface Props {
  /** the game's estimate */
  estimate: PatchEstimate;
  /** the page's language */
  lang: string;
}

/** one game's next patch: a countdown and a track to the estimate, or why there is none */
export const NextPatchRow: FunctionComponent<Props> = ({ estimate, lang }) => {
  const src = gameBadge(estimate.k);
  const icon = src ? <img src={src} alt="" /> : <em />;
  const colorStyle = gameColor(estimate.k);
  const head = (countdown: ComponentChildren) => (
    <div class="pt">
      <b>{gameName(estimate.k)}</b>
      <span class="cd">{countdown}</span>
    </div>
  );
  if (!estimate.n || !estimate.cur || !estimate.since)
    return (
      <div class="next-patch-row none" style={colorStyle} data-g={estimate.k}>
        {icon}
        <div>
          {head(t("land.noEst"))}
          <p>{t("land.npNone")}</p>
          <div class="track" />
        </div>
      </div>
    );
  const href = `/${estimate.k}/latest/`;
  if (!estimate.next || estimate.avg === undefined)
    return (
      <a class="next-patch-row one" href={href} style={colorStyle} data-g={estimate.k}>
        {icon}
        <div>
          {head(t("land.noEst"))}
          <p>
            <span class="v">{estimate.cur}</span>{" "}
            {t(estimate.und ? "land.npUndated" : estimate.few ? "land.npFew" : "land.npOne", {
              t: span((Date.now() - estimate.since) / DAY_MS, lang),
              g: shortGameName(estimate.k),
            })}
          </p>
          <div class="track">
            <b />
          </div>
          <div class="ends">
            <span>
              {estimate.cur} · {date(estimate.since, lang, SHORT_DATE)}
            </span>
            <span>
              {estimate.nv} · {t("land.npUnknown")}
            </span>
          </div>
        </div>
      </a>
    );
  const remaining = estimate.next - Date.now();
  // past the estimate: count how late it is instead, and fill the track
  const late = remaining <= 0;
  const distance = Math.abs(remaining);
  const progress = late
    ? 100
    : ((Date.now() - estimate.since) / (estimate.next - estimate.since)) * 100;
  // late: the track runs from the patch to now, with a mark where it was due; the mark stays
  // between 45% and 80% so the overrun and its label always fit (a patch twice as late as usual is
  // rare)
  const duePercent = late
    ? Math.min(
        80,
        Math.max(45, ((estimate.next - estimate.since) / (Date.now() - estimate.since)) * 100),
      )
    : progress;
  const countdownParts = (
    <>
      <CountdownPart value={Math.floor(distance / DAY_MS)} unit="day" lang={lang} />{" "}
      <CountdownPart value={Math.floor((distance % DAY_MS) / 36e5)} unit="hour" lang={lang} />
    </>
  );
  return (
    <a
      class={late ? "next-patch-row late" : "next-patch-row"}
      href={href}
      style={colorStyle}
      data-g={estimate.k}
    >
      {icon}
      <div>
        {head(
          <>
            <span>{countdownParts}</span>
            {late && <small class="lt">{t("land.npLate")}</small>}
          </>,
        )}
        <p>
          <span class="v">
            {estimate.cur} → {estimate.nv}
          </span>{" "}
          {late
            ? t("land.npWas", { d: date(estimate.next, lang, WEEKDAY_DATE) })
            : (estimate.sd || 0) >= 0.5 && hasPlusMinus()
              ? keepPlusMinus(
                  t("land.npExpPm", {
                    d: date(estimate.next, lang, WEEKDAY_DATE),
                    pm: days(estimate.sd || 0, lang),
                  }),
                )
              : t("land.npExp", { d: date(estimate.next, lang, WEEKDAY_DATE) })}{" "}
          · {t("land.npEvery", { n: days(estimate.avg, lang) })}
        </p>
        <div class="track">
          <i style={`width:${duePercent}%`} />
          {late && <s style={`left:${duePercent}%`} />}
          <b style={`left:${progress}%`} />
        </div>
        {late ? (
          <div class="ends" style={`grid-template-columns:${duePercent}% minmax(0,1fr)`}>
            <span>
              <span>
                {estimate.cur} · {date(estimate.since, lang, SHORT_DATE)}
              </span>
              <span>
                {estimate.nv} · {date(estimate.next, lang, SHORT_DATE)}
              </span>
            </span>
            <span class="lv">
              <span>+{countdownParts}</span>
            </span>
          </div>
        ) : (
          <div class="ends">
            <span>
              {estimate.cur} · {date(estimate.since, lang, SHORT_DATE)}
            </span>
            <span>{Math.round(progress)}%</span>
            <span>
              {estimate.nv} · {date(estimate.next, lang, SHORT_DATE)}
            </span>
          </div>
        )}
      </div>
    </a>
  );
};

if (import.meta.env.MODE === "development") NextPatchRow.displayName = "NextPatchRow";

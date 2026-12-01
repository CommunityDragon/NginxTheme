// One game's next-patch row: a countdown and a track from its patch to the estimate, or why there
// is no estimate yet
import type { ComponentChildren, FunctionComponent } from "preact";
import { t } from "../../../core/i18n";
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
} from "../state/format";
import type { PatchEstimate } from "../state/next-patch";
import { CountdownPart } from "./CountdownPart";

/** NextPatchRow's props */
export interface NextPatchRowProps {
  /** the game's estimate */
  estimate: PatchEstimate;
  /** the page's language */
  lang: string;
}

/** one game's next patch: a countdown and a track to the estimate, or why there is none */
export const NextPatchRow: FunctionComponent<NextPatchRowProps> = ({ estimate, lang }) => {
  const src = gameBadge(estimate.game);
  const icon = src ? <img src={src} alt="" /> : <em />;
  const colorStyle = gameColor(estimate.game);
  const head = (countdown: ComponentChildren) => (
    <div class="pt">
      <b>{gameName(estimate.game)}</b>
      <span class="cd">{countdown}</span>
    </div>
  );
  if (!estimate.patchCount || !estimate.current || !estimate.since)
    return (
      <div class="next-patch-row none" style={colorStyle} data-g={estimate.game}>
        {icon}
        <div>
          {head(t("land.noEst"))}
          <p>{t("land.npNone")}</p>
          <div class="track" />
        </div>
      </div>
    );
  const href = `/${estimate.game}/latest/`;
  if (!estimate.next || estimate.averageDays === undefined)
    return (
      <a class="next-patch-row one" href={href} style={colorStyle} data-g={estimate.game}>
        {icon}
        <div>
          {head(t("land.noEst"))}
          <p>
            <span class="v">{estimate.current}</span>{" "}
            {t(
              estimate.hasUndated
                ? "land.npUndated"
                : estimate.fewGaps
                  ? "land.npFew"
                  : "land.npOne",
              {
                t: span((Date.now() - estimate.since) / DAY_MS, lang),
                g: shortGameName(estimate.game),
              },
            )}
          </p>
          <div class="track">
            <b />
          </div>
          <div class="ends">
            <span>
              {estimate.current} · {date(estimate.since, lang, SHORT_DATE)}
            </span>
            <span>
              {estimate.nextVersion} · {t("land.npUnknown")}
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
      data-g={estimate.game}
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
            {estimate.current} → {estimate.nextVersion}
          </span>{" "}
          {late
            ? t("land.npWas", { d: date(estimate.next, lang, WEEKDAY_DATE) })
            : (estimate.spreadDays || 0) >= 0.5 && hasPlusMinus()
              ? keepPlusMinus(
                  t("land.npExpPm", {
                    d: date(estimate.next, lang, WEEKDAY_DATE),
                    pm: days(estimate.spreadDays || 0, lang),
                  }),
                )
              : t("land.npExp", { d: date(estimate.next, lang, WEEKDAY_DATE) })}{" "}
          · {t("land.npEvery", { n: days(estimate.averageDays, lang) })}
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
                {estimate.current} · {date(estimate.since, lang, SHORT_DATE)}
              </span>
              <span>
                {estimate.nextVersion} · {date(estimate.next, lang, SHORT_DATE)}
              </span>
            </span>
            <span class="lv">
              <span>+{countdownParts}</span>
            </span>
          </div>
        ) : (
          <div class="ends">
            <span>
              {estimate.current} · {date(estimate.since, lang, SHORT_DATE)}
            </span>
            <span>{Math.round(progress)}%</span>
            <span>
              {estimate.nextVersion} · {date(estimate.next, lang, SHORT_DATE)}
            </span>
          </div>
        )}
      </div>
    </a>
  );
};

if (import.meta.env.MODE === "development") NextPatchRow.displayName = "NextPatchRow";

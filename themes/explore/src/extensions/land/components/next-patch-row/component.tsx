// One game's next-patch row: a countdown and a track from its patch to the estimate, or why there
// is no estimate yet
import type { ComponentChildren, FunctionComponent } from "preact";
import { t } from "../../../../core/i18n";
import { badge, DAY, date, days, gc, name, pmOk, pmx, S, short, span, W } from "../../state/format";
import type { M } from "../../state/next-patch";
import { CountdownPart } from "../countdown-part";

export interface Props {
  /** the game's estimate */
  estimate: M;
  /** the page's language */
  lang: string;
}

export const NextPatchRow: FunctionComponent<Props> = ({ estimate: m, lang: l }) => {
  const src = badge(m.k);
  const ic = src ? <img src={src} alt="" /> : <em />;
  const st = gc(m.k);
  const head = (cd: ComponentChildren) => (
    <div class="pt">
      <b>{name(m.k)}</b>
      <span class="cd">{cd}</span>
    </div>
  );
  if (!m.n || !m.cur || !m.since)
    return (
      <div class="next-patch-row none" style={st} data-g={m.k}>
        {ic}
        <div>
          {head(t("land.noEst"))}
          <p>{t("land.npNone")}</p>
          <div class="track" />
        </div>
      </div>
    );
  const href = `/${m.k}/latest/`;
  if (!m.next || m.avg === undefined)
    return (
      <a class="next-patch-row one" href={href} style={st} data-g={m.k}>
        {ic}
        <div>
          {head(t("land.noEst"))}
          <p>
            <span class="v">{m.cur}</span>{" "}
            {t(m.und ? "land.npUndated" : m.few ? "land.npFew" : "land.npOne", {
              t: span((Date.now() - m.since) / DAY, l),
              g: short(m.k),
            })}
          </p>
          <div class="track">
            <b />
          </div>
          <div class="ends">
            <span>
              {m.cur} · {date(m.since, l, S)}
            </span>
            <span>
              {m.nv} · {t("land.npUnknown")}
            </span>
          </div>
        </div>
      </a>
    );
  const ms = m.next - Date.now();
  // past the estimate: count how late it is instead, and fill the track
  const late = ms <= 0;
  const a = Math.abs(ms);
  const p = late ? 100 : ((Date.now() - m.since) / (m.next - m.since)) * 100;
  // late: the track runs from the patch to now, with a mark where it was due; the mark stays between
  // 45% and 80% so the overrun and its label always fit (a patch twice as late as usual is rare)
  const e = late
    ? Math.min(80, Math.max(45, ((m.next - m.since) / (Date.now() - m.since)) * 100))
    : p;
  const dh = (
    <>
      <CountdownPart value={Math.floor(a / DAY)} unit="day" lang={l} />{" "}
      <CountdownPart value={Math.floor((a % DAY) / 36e5)} unit="hour" lang={l} />
    </>
  );
  return (
    <a class={late ? "next-patch-row late" : "next-patch-row"} href={href} style={st} data-g={m.k}>
      {ic}
      <div>
        {head(
          <>
            <span>{dh}</span>
            {late && <small class="lt">{t("land.npLate")}</small>}
          </>,
        )}
        <p>
          <span class="v">
            {m.cur} → {m.nv}
          </span>{" "}
          {late
            ? t("land.npWas", { d: date(m.next, l, W) })
            : (m.sd || 0) >= 0.5 && pmOk()
              ? pmx(
                  t("land.npExpPm", {
                    d: date(m.next, l, W),
                    pm: days(m.sd || 0, l),
                  }),
                )
              : t("land.npExp", { d: date(m.next, l, W) })}{" "}
          · {t("land.npEvery", { n: days(m.avg, l) })}
        </p>
        <div class="track">
          <i style={`width:${e}%`} />
          {late && <s style={`left:${e}%`} />}
          <b style={`left:${p}%`} />
        </div>
        {late ? (
          <div class="ends" style={`grid-template-columns:${e}% minmax(0,1fr)`}>
            <span>
              <span>
                {m.cur} · {date(m.since, l, S)}
              </span>
              <span>
                {m.nv} · {date(m.next, l, S)}
              </span>
            </span>
            <span class="lv">
              <span>+{dh}</span>
            </span>
          </div>
        ) : (
          <div class="ends">
            <span>
              {m.cur} · {date(m.since, l, S)}
            </span>
            <span>{Math.round(p)}%</span>
            <span>
              {m.nv} · {date(m.next, l, S)}
            </span>
          </div>
        )}
      </div>
    </a>
  );
};

if (import.meta.env.MODE === "development") NextPatchRow.displayName = "NextPatchRow";

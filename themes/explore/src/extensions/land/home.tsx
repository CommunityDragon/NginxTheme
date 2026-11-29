// Home (/) under the game tiles: every game's recent updates on a timeline (the newest one as a
// spotlight on its game's art) and, beside it, when each game should patch next.
// The estimate only uses that game's own patch history: the gaps between its last KEEP patches,
// averaged with the newest gap weighing 1, the one before DECAY, then DECAY², ...
import "./home.css";
import type { ComponentChildren } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { t, tn } from "../../core/i18n";
import {
  type Ch,
  cap,
  cmp,
  type Digest,
  type Ex,
  OTHER,
  type Other,
  patchOf,
} from "./data";

/** the "± n days" form only in a language that has it: one that has "expected {d}" but not yet that
 *  form keeps its own sentence, rather than mixing in the English one (A2-n6) */
const pmOk = () => {
  const L = window.CD.L;
  return !L?.["land.npExp"] || !!L["land.npExpPm"];
};

/** each game's accent colour; its names come from games.<k> and games.<k>Short */
const G = {
  lol: "#22c3dd",
  tft: "#a17bff",
  val: "#ff4655",
  "2xko": "#c6f35e",
  lor: "#e0ae4f",
} as const;
export type GK = keyof typeof G;
const d = document;
const badge = (g: GK) =>
  d.querySelector<HTMLImageElement>(`#gpop [data-g="${g}"] img`)?.src;
const art = (g: GK) =>
  d.querySelector<HTMLImageElement>(`.gamerow a[href^="/${g}/"] .ga`)?.src;
const name = (g: GK) => t(`games.${g}`);
const short = (g: GK) => t(`games.${g}Short`);

const DAY = 864e5;
const DECAY = 0.8;
const KEEP = 20;
// fewer gaps than this are no pace yet (two gaps put VALORANT at "every ~8 days" and weeks late)
const MIN = 3;
const GD = "plugins/rcp-be-lol-game-data/global/default";

type DO = Intl.DateTimeFormatOptions;
const S: DO = { day: "numeric", month: "short" };
const W: DO = { weekday: "short", day: "numeric", month: "short" };
const loc = (l: string) => (l === "en" ? "en-GB" : l);
// en-GB's September is "Sept", one letter longer than every other month
const date = (ts: number, l: string, o?: DO) =>
  new Date(ts)
    .toLocaleDateString(
      loc(l),
      o ||
        (new Date(ts).getFullYear() === new Date().getFullYear()
          ? S
          : { ...S, year: "numeric" }),
    )
    .replace(/\bSept\b(?!\.)/, "Sep");
const clock = (ts: number, l: string) =>
  new Date(ts).toLocaleTimeString(loc(l), {
    hour: "2-digit",
    minute: "2-digit",
  });
// "12 minutes ago", "3 hours ago", "yesterday", "5 days ago", then "4 Nov"
function ago(ts: number, l: string) {
  const a = Date.now() - ts;
  const r = new Intl.RelativeTimeFormat(l, { numeric: "auto" });
  if (a < 36e5) return r.format(-Math.max(1, Math.round(a / 6e4)), "minute");
  if (a < DAY) return r.format(-Math.round(a / 36e5), "hour");
  if (a < 14 * DAY) return r.format(-Math.max(1, Math.round(a / DAY)), "day");
  return date(ts, l);
}
const num = (n: number, l: string, f = 0) =>
  n.toLocaleString(l, { maximumFractionDigits: f });
// durations and sizes in the UI language, plural and word order included: "3 days", "3 Tage",
// "3 jours", "3일", "3天"; narrow for the countdown ("3d", "3 T.", "3j")
type UD = "long" | "short" | "narrow";
const unit = (u: string, l: string, ud: UD = "long", f = 0) =>
  new Intl.NumberFormat(l, {
    style: "unit",
    unit: u,
    unitDisplay: ud,
    maximumFractionDigits: f,
  });
// number and unit never split across lines ("~14 / Tage"), nor "±" from its figure
const days = (n: number, l: string) =>
  unit("day", l, "long", n < 10 ? 1 : 0)
    .format(n)
    .replace(/ /g, "\u00a0");
const pmx = (s: string) => s.replace("± ", "±\u00a0");
const span = (n: number, l: string) =>
  n >= 1 ? days(n, l) : unit("hour", l).format(Math.max(1, Math.round(n * 24)));
/** a countdown part, its unit small: 3<small>d</small> */
const part = (n: number, u: string, l: string) =>
  unit(u, l, "narrow")
    .formatToParts(n)
    .map((x, i) =>
      x.type === "unit" ? <small key={i}>{x.value}</small> : x.value,
    );

/* ---------- recent updates ---------- */
interface It {
  ts: number;
  k: GK;
  href: string;
  t: string;
  s: string;
  /** League: champions that came with it, and on which channel their art is */
  hl?: [Ch[], string];
  e?: Ex;
  /** past the first screenful: behind "Show older patches" */
  old?: boolean;
  /** another game's live folder: its build and counts come with home's data */
  lv?: boolean;
  /** older patches exported later, with no release date: never the spotlight */
  bf?: boolean;
}

function items(g: Digest, l: string): It[] {
  const hm = g.hm;
  const bd = (b?: string) => (b ? t("land.fBuild", { b }) : "");
  const it: It[] = [];
  if (g.pt && g.pv)
    it.push({
      ts: g.pt,
      k: "lol",
      href: "/lol/pbe/",
      t: t("land.fPbe"),
      s: [`pbe/ → ${g.pv}`, bd(g.pb)].filter(Boolean).join(" · "),
      hl: hm && [hm.np, "pbe"],
    });
  g.p.forEach(([v, ts], i) => {
    const nx = g.p[i - 1];
    it.push(
      nx
        ? {
            ts,
            k: "lol",
            href: `/lol/${v}/`,
            t: t("land.fOld", { v }),
            s: t("land.fOldMeta", {
              next: nx[0],
              n: days(Math.round((nx[1] - ts) / DAY), l),
            }),
          }
        : {
            ts,
            k: "lol",
            href: "/lol/latest/",
            t: t("land.fLive", { v }),
            s: [`latest/ → ${v}`, bd(g.lb)].filter(Boolean).join(" · "),
            hl: hm && [hm.nl, "latest"],
          },
    );
  });
  for (const k of OTHER) {
    const x = g.x[k];
    if (!x) continue;
    const e = hm?.e[k];
    // VALORANT's folder ends in its build: before home's data (or without its export), that is it
    const b = e?.n || (k === "val" ? /\.(\d{6,})$/.exec(x[0])?.[1] : undefined);
    const lp = patchOf(k, x[0]);
    it.push({
      ts: x[1],
      k,
      href: `/${k}/latest/`,
      t: t("land.fUpd", { v: lp }),
      // VALORANT's folder already ends in its build ("13.10.00.5893614")
      s:
        b && x[0].endsWith(b)
          ? cap(bd(b))
          : [`latest/ → ${x[0]}`, bd(b)].filter(Boolean).join(" · "),
      e,
      lv: true,
    });
    const y = g.y?.[k];
    if (!y) continue;
    if (y.pb)
      it.push({
        ts: y.pb[1],
        k,
        href: `/${k}/pbe/`,
        t: t("land.fPbe"),
        s: `pbe/ → ${y.pb[0]}`,
      });
    // its earlier patches, each until the next one came out
    y.h.forEach(([v, ts, f], i) => {
      const nx = y.h[i - 1];
      if (v !== lp && nx)
        it.push({
          ts,
          k,
          href: `/${k}/${f}/`,
          t: t("land.fOld", { v }),
          s: t("land.fOldMeta", {
            next: nx[0],
            n: days(Math.round((nx[1] - ts) / DAY), l),
          }),
        });
    });
    // patches exported after newer ones: one line, when they were added
    const u = y.u;
    if (u.length)
      it.push({
        ts: Math.max(...u.map((p) => p[1])),
        k,
        href: `/${k}/`,
        t: t("land.fAdded", {
          v: u.length > 1 ? `${u[u.length - 1][0]} – ${u[0][0]}` : u[0][0],
        }),
        s: tn("land.fAddedN", u.length),
        bf: true,
      });
  }
  return it.sort((a, b) => b.ts - a.ts).map((x, i) => ({ ...x, old: i > 8 }));
}

// "New  Ambessa  Mel"
function Champs({ hl: [list, ch] }: { hl: [Ch[], string] }) {
  return (
    <span class="hl">
      <i>{t("land.newChamps")}</i>
      {list.map((c) => (
        <span key={c[0]}>
          <img
            src={`/lol/${ch}/${GD}/${c[2].replace(/^\/lol-game-data\/assets\//i, "").toLowerCase()}`}
            alt=""
            loading="lazy"
          />
          {c[1]}
        </span>
      ))}
    </span>
  );
}

const exLine = (e: Ex | undefined) =>
  e?.f
    ? t("land.fCount", {
        f: tn("list.nFiles", e.f),
        i: tn("land.nImages", e.i || 0),
      })
    : "";
const size = (b: number, l: string) =>
  b > 1e9
    ? unit("gigabyte", l, "short", 1).format(b / 1e9)
    : unit("megabyte", l, "short", 1).format(b / 1e6);
// "21m53s" -> "22 min", "1h4m2s" -> "64 min"
const took = (s: string, l: string) => {
  const m = /(?:(\d+)h)?(?:(\d+)m)?(?:([\d.]+)s)?/.exec(s) || [];
  const n = Math.max(
    1,
    Math.round((+(m[1] || 0) * 3600 + +(m[2] || 0) * 60 + +(m[3] || 0)) / 60),
  );
  return unit("minute", l, "short").format(n);
};

/** what an export adds, as ghost text (a bar the size of the words) while home's data still loads
 *  after the early draw, so the spotlight's stats and an update's counts take their room already:
 *  about each game's export today (digits are tabular, so only how many there are matters) */
const GHOST: Record<Other, Ex> = {
  tft: { f: 888888, b: 8.8e9, i: 888888, d: "28m", n: "8888888" },
  // VALORANT's build is the end of its folder's name, so it is there already
  val: { f: 888888, b: 38.8e9, i: 88888, d: "48m" },
  "2xko": { f: 88888, b: 8.8e9, i: 88888, d: "28m", n: "8888888" },
  lor: { f: 888888, b: 18.8e9, i: 88888, d: "8s" },
};
const ghost = (s: ComponentChildren) => (
  <span class="skt" aria-hidden="true">
    {s}
  </span>
);
const same = (s: string) => s;
function Spot({ x, l, pend }: { x: It; l: string; pend?: boolean }) {
  const img = art(x.k);
  const g = !x.e?.f && pend && x.lv;
  const e = g ? GHOST[x.k as Other] : x.e;
  const w = g ? ghost : same;
  return (
    <a class="sp" href={x.href} style={`--gc:${G[x.k]}`} data-g={x.k}>
      {img && <img class="art" src={img} alt="" />}
      <div>
        {/* one line: the game's name (also in the heading) gives way first, with an ellipsis */}
        <div class="k">
          <i />
          <span>{t("land.spLatest")}&nbsp;·&nbsp;</span>
          <span class="kn">{name(x.k)}</span>
          <span>&nbsp;·&nbsp;{ago(x.ts, l)}</span>
        </div>
        <h3>{t("land.spHead", { g: short(x.k), t: x.t })}</h3>
        <p>{x.s}</p>
        {e?.f ? (
          // keyed, so the real stats replace the ghost ones (and fade in) rather than fill them
          <div class={g ? "st pend" : "st"} key={g ? "pend" : "st"}>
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
          !!x.hl?.[0].length && <Champs hl={x.hl} />
        )}
      </div>
      <span class="go">{t("land.spOpen")} →</span>
    </a>
  );
}

type WI = { firstDay: number };
/** days since this week began, from the language's first weekday (1 Monday … 7 Sunday; Monday where
 *  the browser cannot tell) */
function weekDay(n: Date, l: string) {
  let f = 1;
  try {
    const o = new Intl.Locale(loc(l)) as Intl.Locale & {
      getWeekInfo?: () => WI;
      weekInfo?: WI;
    };
    f = (o.getWeekInfo?.() || o.weekInfo)?.firstDay || 1;
  } catch {}
  return (n.getDay() - (f % 7) + 7) % 7;
}

// "Today", "Yesterday", "This week" (the calendar week, not the last seven days: on a Friday last
// Saturday is not this week), then the month ("November", "March 2025")
function dayOf(ts: number, l: string) {
  const a = new Date(ts);
  const n = new Date();
  const k = Math.round(
    (new Date(n.toDateString()).getTime() -
      new Date(a.toDateString()).getTime()) /
      DAY,
  );
  if (k <= 0) return t("land.today");
  if (k === 1) return t("land.yesterday");
  if (k <= weekDay(n, l)) return t("land.thisWeek");
  return a.toLocaleDateString(loc(l), {
    month: "long",
    year: a.getFullYear() === n.getFullYear() ? undefined : "numeric",
  });
}

function Feed({ g, l, wait }: { g: Digest; l: string; wait?: boolean }) {
  const [more, setMore] = useState(false);
  const all = items(g, l);
  // the spotlight: the newest update that is not a backfill
  const top = all.find((x) => !x.bf);
  const rest = all.filter((x) => x !== top && (more || !x.old));
  const rows = [];
  let last = "";
  for (const x of rest.slice(0, more ? 60 : 8)) {
    const day = dayOf(x.ts, l);
    if (day !== last) {
      rows.push(
        <div class="fi day" key={`d${day}`}>
          <span />
          <i class="nd" />
          <span>{day}</span>
        </div>,
      );
      last = day;
    }
    const sub = [x.s, exLine(x.e)].filter(Boolean).join(" · ");
    // an update's build and counts to come (League's lines have neither)
    const gx = wait && x.lv ? GHOST[x.k as Other] : undefined;
    const src = badge(x.k);
    rows.push(
      <a
        class="fi"
        href={x.href}
        style={`--gc:${G[x.k]}`}
        data-g={x.k}
        key={x.href + x.ts}
      >
        <time dateTime={new Date(x.ts).toISOString()}>
          {cap(ago(x.ts, l))}
          <small>
            <span>{date(x.ts, l, W)}</span>
            <span class="cs">, </span>
            <span>{clock(x.ts, l)}</span>
          </small>
        </time>
        <i class="nd" />
        <span class="fb">
          <b>
            {x.t}
            {Date.now() - x.ts < DAY && <em>{t("land.fNew")}</em>}
          </b>
          <span class="fm">
            {sub}
            {gx && (
              <>
                {" · "}
                {ghost(
                  [gx.n && t("land.fBuild", { b: gx.n }), exLine(gx)]
                    .filter(Boolean)
                    .join(" · "),
                )}
              </>
            )}
          </span>
          {!!x.hl?.[0].length && <Champs hl={x.hl} />}
        </span>
        <span class="gt">
          {src && <img src={src} alt="" />}
          {short(x.k)}
        </span>
      </a>,
    );
  }
  // a row's date and time share a line when every row's fit the column (--tc); when one does not
  // (most dates in some languages, a long weekday and month in others), every row puts the time on
  // a line of its own, so the column reads the same down the list
  const tl = useRef<HTMLDivElement>(null);
  const [t2, setT2] = useState(false);
  useLayoutEffect(() => {
    const e = tl.current;
    if (!e) return;
    const fit = () => {
      if (!e.isConnected) return;
      const tc = parseFloat(getComputedStyle(e).getPropertyValue("--tc"));
      let m = Number.NEGATIVE_INFINITY;
      for (const s of e.querySelectorAll("time small")) {
        let w = 0;
        for (const c of s.children) w += (c as HTMLElement).offsetWidth;
        m = Math.max(m, w - tc);
      }
      // stacked rows measure a pixel or so apart from inline ones: without the margin a date that only just
      // overflows would flip the layout back and forth on every render
      setT2((t) => (t ? m > -2 : m > 0));
    };
    fit();
    d.fonts?.ready.then(fit);
  });
  return (
    <div>
      {top && <Spot x={top} l={l} pend={wait} />}
      <div class={t2 ? "tl t2" : "tl"} ref={tl}>
        {rows}
      </div>
      {all.some((x) => x.old) && (
        <button type="button" class="more" onClick={() => setMore(!more)}>
          {t(more ? "land.less" : "land.more")}
        </button>
      )}
    </div>
  );
}

/* ---------- next patch ---------- */
interface M {
  k: GK;
  n: number;
  cur?: string;
  since?: number;
  nv?: string;
  avg?: number;
  sd?: number;
  next?: number;
  /** older patches without a release date exist: it is not the only one */
  und?: boolean;
  /** dated, but too few gaps yet for a pace */
  few?: boolean;
}
/** pb: the version on PBE, which is the next one when it is newer than the live patch */
function model(
  k: GK,
  ps: [string, number, ...unknown[]][],
  pb?: string,
  und?: boolean,
): M {
  if (!ps.length) return { k, n: 0 };
  const [cur, since] = ps[0];
  const m: M = {
    k,
    n: ps.length,
    cur,
    since,
    nv: pb && cmp(pb, cur) > 0 ? pb : cur.replace(/\d+$/, (x) => `${+x + 1}`),
    und,
  };
  const raw = ps
    .slice(1, KEEP + 1)
    .map(([, ts], i) => (ps[i][1] - ts) / DAY)
    .filter((v) => v > 0);
  // a gap over three times the usual is a hole in the history (versions not exported), not a pace
  const med = [...raw].sort((a, b) => a - b)[raw.length >> 1];
  const gaps = raw
    .filter((v) => v <= 3 * med)
    .map((v, i) => [v, DECAY ** i] as const);
  if (gaps.length < MIN) return { ...m, few: gaps.length > 0 };
  const w = gaps.reduce((s, [, x]) => s + x, 0);
  const avg = gaps.reduce((s, [v, x]) => s + v * x, 0) / w;
  const sd = Math.sqrt(
    gaps.reduce((s, [v, x]) => s + x * (v - avg) ** 2, 0) / w,
  );
  return { ...m, avg, sd, next: since + avg * DAY };
}

function Row({ m, l }: { m: M; l: string }) {
  const src = badge(m.k);
  const ic = src ? <img src={src} alt="" /> : <em />;
  const st = `--gc:${G[m.k]}`;
  const head = (cd: ComponentChildren) => (
    <div class="pt">
      <b>{name(m.k)}</b>
      <span class="cd">{cd}</span>
    </div>
  );
  if (!m.n || !m.cur || !m.since)
    return (
      <div class="pr none" style={st} data-g={m.k}>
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
      <a class="pr one" href={href} style={st} data-g={m.k}>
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
    ? Math.min(
        80,
        Math.max(45, ((m.next - m.since) / (Date.now() - m.since)) * 100),
      )
    : p;
  const dh = (
    <>
      {part(Math.floor(a / DAY), "day", l)}{" "}
      {part(Math.floor((a % DAY) / 36e5), "hour", l)}
    </>
  );
  return (
    <a class={late ? "pr late" : "pr"} href={href} style={st} data-g={m.k}>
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
}

/* ---------- placeholders while the digest loads: the same boxes, so nothing moves when it lands ---------- */
const bar = (w: number) => <span class="skl" style={`width:${w}%`} />;
/** what each game's row says before home's data, as ghost words: today's version lengths (digits are
 *  tabular, so only how many there are matters) */
const NV: Record<GK, string> = {
  lol: "88.88",
  tft: "88.8",
  val: "88.88",
  "2xko": "8.8",
  lor: "8.88",
};
/** each row as the real one reads today (League's estimate first, the others with one patch and no
 *  estimate yet), its words as ghosts, so a title, sentence or end wraps where the real one will */
const NextSk = ({ l }: { l: string }) => {
  const now = Date.now();
  return (
    <div class="np sk" aria-hidden="true">
      {(["lol", ...OTHER] as const).map((k, i) => {
        const v = <span class="v">{i ? NV[k] : `${NV[k]} → ${NV[k]}`}</span>;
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
                <span>{ghost(`${NV[k]} · ${date(now - 2 * DAY, l, S)}`)}</span>
                {!i && <span>{ghost("88%")}</span>}
                <span>
                  {ghost(
                    `${NV[k]} · ${i ? t("land.npUnknown") : date(now + 12 * DAY, l, S)}`,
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
const FeedSk = () => (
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

// the sticky column takes the card's height (--ch, home.css: before any scroll, a card taller than
// the window sticks by its bottom). Scrolling then moves its top with the page, held between
// 76px (below the nav) and its bottom 16px above the window's, so scrolling down shows the bottom
// and scrolling up the top: the card never stays stuck with its top under the nav
let card: HTMLElement | undefined;
let cardH = 0;
let lastY = 0;
let cardTop = Number.NaN;
const move = () => {
  const s = card?.parentElement;
  if (!s) return;
  if (Number.isNaN(cardTop))
    cardTop = Number.parseFloat(getComputedStyle(s).top) || 76;
  const n = Math.min(
    76,
    Math.max(innerHeight - cardH - 16, cardTop + lastY - scrollY),
  );
  lastY = scrollY;
  if (n === cardTop) return;
  cardTop = n;
  s.style.top = `${n}px`;
};
const stick = (e: HTMLElement | null) => {
  const c = e?.parentElement;
  if (!e || !c || e === card) return;
  if (!card) {
    lastY = scrollY;
    addEventListener("scroll", move, { passive: true });
    addEventListener("resize", move);
  }
  card = e;
  cardTop = Number.NaN;
  new ResizeObserver(() => {
    if (e !== card) return;
    cardH = e.offsetHeight;
    c.style.setProperty("--ch", `${cardH}px`);
    move();
  }).observe(e);
};

function Next({ g, l, wait }: { g?: Digest; l: string; wait?: boolean }) {
  const hm = g?.hm;
  // home's data comes after the patch lists (fetchDigest's early draw): placeholders until then
  if (!g || !hm) return !g || wait ? <NextSk l={l} /> : <div class="np" />;
  // League folders before 10.1 carry the date of a 2019 bulk import, not when they shipped
  const ms = [
    model(
      "lol",
      g.p.filter(([v]) => cmp(v, "10.1") >= 0),
      g.pv && patchOf("lol", g.pv),
    ),
    ...OTHER.map((k) => {
      const y = g.y?.[k];
      return model(k, y?.h || [], y?.pb && patchOf(k, y.pb[0]), !!y?.u.length);
    }),
  ];
  const rank = (m: M) => m.next || (m.n ? 9e15 : 9e16);
  return (
    <div class="np" ref={stick}>
      {ms
        .sort((a, b) => rank(a) - rank(b))
        .map((m) => (
          <Row m={m} l={l} key={m.k} />
        ))}
      <p class="how">{tn("land.npHow", KEEP)}</p>
    </div>
  );
}

/** g missing: all placeholders; wait: g has no home data yet (still loading); fin: placeholders
 *  were on screen, so what replaces them fades in */
export function Home({
  g,
  CD,
  wait,
  fin,
}: {
  g?: Digest;
  CD: CDGlobal;
  wait?: boolean;
  fin?: boolean;
}) {
  const l = CD.lang;
  return (
    <section class={fin ? "ru fin" : "ru"} aria-busy={!g || !!wait}>
      <div>
        <div class="hd">
          <h2>{t("land.recent")}</h2>
          <p class="lead">{t("land.recentLead")}</p>
        </div>
        {g ? <Feed g={g} l={l} wait={wait} /> : <FeedSk />}
      </div>
      <aside>
        <div class="hd">
          <h2>{t("land.next")}</h2>
          <p class="lead">{t("land.nextLead")}</p>
        </div>
        <div>
          <Next g={g} l={l} wait={wait} />
        </div>
      </aside>
    </section>
  );
}

// Home (/) under the game tiles: every game's recent updates on a timeline (the newest one as a
// spotlight on its game's art) and, beside it, when each game should patch next.
// The estimate only uses that game's own patch history: the gaps between its last KEEP patches,
// averaged with the newest gap weighing 1, the one before DECAY, then DECAY², ...
import "./home.css";
import type { ComponentChildren } from "preact";
import { useState } from "preact/hooks";
import { t } from "../../core/i18n";
import { type Ch, cap, cmp, type Digest, type Ex, OTHER } from "./data";

const G = {
  lol: ["#22c3dd", "LoL"],
  tft: ["#a17bff", "TFT"],
  val: ["#ff4655", "VALORANT"],
  "2xko": ["#c6f35e", "2XKO"],
} as const;
export type GK = keyof typeof G;
const d = document;
const badge = (g: GK) =>
  d.querySelector<HTMLImageElement>(`#gpop [data-g="${g}"] img`)?.src;
const art = (g: GK) =>
  d.querySelector<HTMLImageElement>(`.gamerow a[href^="/${g}/"] .ga`)?.src;
const name = (g: GK) =>
  g === "lol" ? t("games.lol") : g === "tft" ? t("games.tft") : G[g][1];

const DAY = 864e5;
const DECAY = 0.8;
const KEEP = 20;
const GD = "plugins/rcp-be-lol-game-data/global/default";

type DO = Intl.DateTimeFormatOptions;
const S: DO = { day: "numeric", month: "short" };
const W: DO = { weekday: "short", day: "numeric", month: "short" };
const loc = (l: string) => (l === "en" ? "en-GB" : l);
const date = (ts: number, l: string, o?: DO) =>
  new Date(ts).toLocaleDateString(
    loc(l),
    o ||
      (new Date(ts).getFullYear() === new Date().getFullYear()
        ? S
        : { ...S, year: "numeric" }),
  );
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
const days = (n: number, l: string) =>
  t(n === 1 ? "land.nDay" : "land.nDays", { n: num(n, l, n < 10 ? 1 : 0) });
const span = (n: number, l: string) => {
  if (n >= 1) return days(n, l);
  const h = Math.max(1, Math.round(n * 24));
  return t(h === 1 ? "land.nHour" : "land.nHours", { n: h });
};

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
  /** a League patch older than the last five: behind "Show older patches" */
  old?: boolean;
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
      s: [g.pv, bd(g.pb)].filter(Boolean).join(" · "),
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
            old: i > 4,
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
    const b = e?.n;
    it.push({
      ts: x[1],
      k,
      href: `/${k}/latest/`,
      t: t("land.fUpd", { v: /^\d+\.\d+/.exec(x[0])?.[0] || x[0] }),
      // VALORANT's folder already ends in its build ("13.10.00.5893614")
      s:
        b && x[0].endsWith(b)
          ? cap(bd(b))
          : [`latest/ → ${x[0]}`, bd(b)].filter(Boolean).join(" · "),
      e,
    });
  }
  return it.sort((a, b) => b.ts - a.ts);
}

// "New  Ambessa  Mel"
function Champs({ hl: [list, ch] }: { hl: [Ch[], string] }) {
  return (
    <span class="hl">
      <i>{t("land.fNew")}</i>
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

const exLine = (e: Ex | undefined, l: string) =>
  e?.f ? t("land.fFiles", { f: num(e.f, l), i: num(e.i || 0, l) }) : "";
const size = (b: number, l: string) =>
  b > 1e9 ? `${num(b / 1e9, l, 1)} GB` : `${num(b / 1e6, l, 1)} MB`;
// "21m53s" -> "22 min", "1h4m2s" -> "64 min"
const took = (s: string) => {
  const m = /(?:(\d+)h)?(?:(\d+)m)?(?:([\d.]+)s)?/.exec(s) || [];
  return t("land.nMin", {
    n: Math.max(
      1,
      Math.round((+(m[1] || 0) * 3600 + +(m[2] || 0) * 60 + +(m[3] || 0)) / 60),
    ),
  });
};

function Spot({ x, l }: { x: It; l: string }) {
  const img = art(x.k);
  const e = x.e;
  return (
    <a class="sp" href={x.href} style={`--gc:${G[x.k][0]}`} data-g={x.k}>
      {img && <img class="art" src={img} alt="" />}
      <div>
        <div class="k">
          <i />
          {t("land.spLatest")} · {name(x.k)} · {ago(x.ts, l)}
        </div>
        <h3>
          {x.k === "lol" ? "League" : G[x.k][1]} {x.t}
        </h3>
        <p>{x.s}</p>
        {e?.f ? (
          <div class="st">
            <div>
              <b>{num(e.f, l)}</b>
              {t("land.spFiles")}
            </div>
            {!!e.b && (
              <div>
                <b>{size(e.b, l)}</b>
                {t("land.spBytes")}
              </div>
            )}
            <div>
              <b>{num(e.i || 0, l)}</b>
              {t("land.spImages")}
            </div>
            {e.d && (
              <div>
                <b>{took(e.d)}</b>
                {t("land.spTook")}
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

// "Today", "Yesterday", "This week", then the month ("November", "March 2025")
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
  if (k < 7) return t("land.thisWeek");
  return a.toLocaleDateString(loc(l), {
    month: "long",
    year: a.getFullYear() === n.getFullYear() ? undefined : "numeric",
  });
}

function Feed({ g, l }: { g: Digest; l: string }) {
  const [more, setMore] = useState(false);
  const all = items(g, l);
  const [top, ...rest] = all.filter((x) => more || !x.old);
  const rows = [];
  let last = "";
  for (const x of rest.slice(0, more ? 40 : 8)) {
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
    const sub = [x.s, exLine(x.e, l)].filter(Boolean).join(" · ");
    const src = badge(x.k);
    rows.push(
      <a
        class="fi"
        href={x.href}
        style={`--gc:${G[x.k][0]}`}
        data-g={x.k}
        key={x.href + x.ts}
      >
        <time dateTime={new Date(x.ts).toISOString()}>
          {cap(ago(x.ts, l))}
          <small>
            {date(x.ts, l, W)}, {clock(x.ts, l)}
          </small>
        </time>
        <i class="nd" />
        <span class="fb">
          <b>
            {x.t}
            {Date.now() - x.ts < DAY && <em>{t("land.fNew")}</em>}
          </b>
          <span class="fm">{sub}</span>
          {!!x.hl?.[0].length && <Champs hl={x.hl} />}
        </span>
        <span class="gt">
          {src && <img src={src} alt="" />}
          {G[x.k][1]}
        </span>
      </a>,
    );
  }
  return (
    <div>
      {top && <Spot x={top} l={l} />}
      <div class="tl">{rows}</div>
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
}
function model(k: GK, ps: [string, number][]): M {
  if (!ps.length) return { k, n: 0 };
  const [cur, since] = ps[0];
  const m: M = {
    k,
    n: ps.length,
    cur,
    since,
    nv: cur.replace(/\d+$/, (x) => `${+x + 1}`),
  };
  const gaps = ps
    .slice(1, KEEP + 1)
    .map(([, ts], i) => [(ps[i][1] - ts) / DAY, DECAY ** i]);
  if (!gaps.length) return m;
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
  const st = `--gc:${G[m.k][0]}`;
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
            {t("land.npOne", {
              t: span((Date.now() - m.since) / DAY, l),
              g: G[m.k][1],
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
      {Math.floor(a / DAY)}
      <small>d</small> {Math.floor((a % DAY) / 36e5)}
      <small>h</small>
    </>
  );
  return (
    <a class={late ? "pr late" : "pr"} href={href} style={st} data-g={m.k}>
      {ic}
      <div>
        {head(
          <>
            {dh}
            {late && <small class="lt">{t("land.npLate")}</small>}
          </>,
        )}
        <p>
          <span class="v">
            {m.cur} → {m.nv}
          </span>{" "}
          {t(late ? "land.npWas" : "land.npExp", { d: date(m.next, l, W) })}
          {!late && (m.sd || 0) >= 0.5 && `, ± ${days(m.sd || 0, l)}`} ·{" "}
          {t("land.npEvery", { n: days(m.avg, l) })}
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

function Next({ g, l }: { g: Digest; l: string }) {
  const hm = g.hm;
  if (!hm) return <div class="np" />;
  // League folders before 10.1 carry the date of a 2019 bulk import, not when they shipped
  const ms = [
    model(
      "lol",
      g.p.filter(([v]) => cmp(v, "10.1") >= 0),
    ),
    ...OTHER.map((k) => model(k, hm.h[k] || [])),
  ];
  const rank = (m: M) => m.next || (m.n ? 9e15 : 9e16);
  return (
    <div class="np">
      {ms
        .sort((a, b) => rank(a) - rank(b))
        .map((m) => (
          <Row m={m} l={l} key={m.k} />
        ))}
      <p class="how">{t("land.npHow", { n: KEEP })}</p>
    </div>
  );
}

export function Home({ g, CD }: { g: Digest; CD: CDGlobal }) {
  const l = CD.lang;
  return (
    <section class="ru">
      <div>
        <div class="hd">
          <h2>{t("land.recent")}</h2>
          <p class="lead">{t("land.recentLead")}</p>
        </div>
        <Feed g={g} l={l} />
      </div>
      <aside>
        <div class="hd">
          <h2>{t("land.next")}</h2>
          <p class="lead">{t("land.nextLead")}</p>
        </div>
        <div>
          <Next g={g} l={l} />
        </div>
      </aside>
    </section>
  );
}

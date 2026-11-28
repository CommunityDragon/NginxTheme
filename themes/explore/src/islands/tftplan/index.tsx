// TFT team planner (?view=tftplan, and the cdragon/tft/ folder): the newest set's units with a cost
// filter, a 10-slot board and the traits the team turns on, with their breakpoints and tiers.
// Data: /<patch>/cdragon/tft/<locale>.json, fetched and trimmed once in a worker (worker.ts), then
// cached in IndexedDB per patch + locale with its Last-Modified. A numbered patch never changes;
// latest / pbe are checked with a HEAD request. The team lives in the hash: #team=Ornn.Xayah
// (apiName without its TFT18_ / DA_18_ prefix)
import { render } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import { t, tn } from "../../core/i18n";
import type { IslandCtx } from "../../core/islands";
import { idbGet, idbSet } from "../../core/store";
import {
  Fail,
  Frame,
  gameUrl,
  HttpErr,
  langOf,
  P,
  riot,
  root,
  shy,
  Wait,
  wide,
  words,
} from "../champion/kit";
import type { Msg, TD, Unit } from "./worker";
import "./tftplan.css";

const COST: Record<number, string> = {
  1: "#9aa4af",
  2: "#1bc660",
  3: "#3c8bff",
  4: "#c440da",
  5: "#ffb93b",
};
const STYLE: Record<number, string> = {
  1: "#a0715e",
  3: "#9fb4c0",
  4: "#e2605a",
  5: "#e6c15a",
  6: "linear-gradient(135deg,#7ef5e1,#c38aff 50%,#ffd27a)",
};
const MAX = 10;
const SIX_H = 6 * 36e5;
// a unit's traits as a list in the UI language ("A, B, C" / "A、B、C"), the formatter made once
let lf: Intl.ListFormat | undefined;
const list = (a: string[]) => {
  try {
    lf ||= new Intl.ListFormat(window.CD.lang, { type: "unit" });
    return lf.format(a);
  } catch {
    return a.join(", ");
  }
};

interface Cached {
  lm: string;
  at: number;
  d: TD;
}

const viaWorker = (u: string) =>
  new Promise<Cached>((res, rej) => {
    const w = new Worker(new URL("./worker.ts", import.meta.url), {
      type: "module",
    });
    w.onmessage = (e: MessageEvent<Msg>) => {
      w.terminate();
      const m = e.data;
      if ("err" in m) rej(new HttpErr(u, m.err));
      else res({ lm: m.lm, at: Date.now(), d: m.d });
    };
    w.onerror = () => {
      w.terminate();
      rej(new HttpErr(u, 0));
    };
    w.postMessage(u);
  });

/** cache first; refresh latest / pbe when Last-Modified moved (or after 6 h without one) */
async function load(patch: string, u: string, show: (c: Cached) => void) {
  const k = `tft1:${P(patch)}:${u.split("/").pop()}`;
  const c = await idbGet<Cached>(k);
  if (c?.d?.u) {
    show(c);
    if (/^\d/.test(patch)) return;
    let stale = !c.lm && Date.now() - c.at > SIX_H;
    if (c.lm)
      stale = await fetch(u, { method: "HEAD" }).then(
        (r) => r.ok && (r.headers.get("last-modified") || c.lm) !== c.lm,
        () => false,
      );
    if (!stale) return;
  }
  const n = await viaWorker(u);
  idbSet(k, n);
  show(n);
}

const readTeam = () =>
  (new URLSearchParams(location.hash.slice(1)).get("team") || "")
    .split(".")
    .filter(Boolean);

function Tile({
  patch,
  u,
  on,
  slot,
  go,
}: {
  patch: string;
  u: Unit;
  on?: boolean;
  slot?: boolean;
  go: (k: string) => void;
}) {
  return (
    <button
      type="button"
      class={`un${slot ? " slot" : ""}${on ? " in" : ""}`}
      style={{ "--cc": COST[u[2]], "--w": wide(u[1]) }}
      title={t("tftplan.tip", {
        name: u[1],
        cost: tn("tftplan.gold", u[2]),
        traits: list(u[3]),
      })}
      aria-label={u[1]}
      aria-pressed={slot ? undefined : !!on}
      onClick={() => go(u[0])}
    >
      <img loading="lazy" src={gameUrl(patch, u[4])} alt="" />
      <span>{shy(u[1], 9.5)}</span>
    </button>
  );
}

function Plan({
  patch,
  d,
  cost,
  toast,
  lang,
}: {
  patch: string;
  d: TD;
  cost: number;
  toast: (m: string) => void;
  // the data's language (BCP 47) when it differs from the UI's (Dutch UI over English data)
  lang?: string;
}) {
  const by = useMemo(() => new Map(d.u.map((u) => [u[0], u])), [d]);
  const [team, setTeam] = useState(() =>
    readTeam()
      .filter((k) => by.has(k))
      .slice(0, MAX),
  );
  useEffect(() => {
    const f = () =>
      setTeam(
        readTeam()
          .filter((k) => by.has(k))
          .slice(0, MAX),
      );
    addEventListener("hashchange", f);
    return () => removeEventListener("hashchange", f);
  }, [by]);
  const save = (n: string[]) => {
    setTeam(n);
    history.replaceState(
      null,
      "",
      n.length ? `#team=${n.join(".")}` : location.pathname + location.search,
    );
  };
  const go = (k: string) => {
    if (team.includes(k)) save(team.filter((x) => x !== k));
    else if (team.length < MAX) save([...team, k]);
    else toast(t("tftplan.full"));
  };
  const [copied, setCopied] = useState(false);
  const copy = () =>
    navigator.clipboard?.writeText(location.href).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => {},
    );

  // traits over the team: count, highest breakpoint reached, its style; active first
  const traits = useMemo(() => {
    const cnt: Record<string, number> = {};
    for (const k of team)
      for (const x of by.get(k)?.[3] || []) cnt[x] = (cnt[x] || 0) + 1;
    return Object.entries(cnt)
      .filter(([x]) => d.t[x])
      .map(([x, c]) => {
        const [icon, mins, styles] = d.t[x];
        let lvl = -1;
        mins.forEach((m, i) => {
          if (c >= m) lvl = i;
        });
        return { x, c, icon, mins, lvl, style: lvl >= 0 ? styles[lvl] : 0 };
      })
      .sort(
        (a, b) =>
          +(b.lvl >= 0) - +(a.lvl >= 0) ||
          b.style - a.style ||
          b.c - a.c ||
          a.x.localeCompare(b.x),
      );
  }, [team, d]);

  const pool = cost ? d.u.filter((u) => u[2] === cost) : d.u;
  return (
    <div class="tfb" lang={lang}>
      <div class="trs">
        <div class="tteam">
          {Array.from({ length: MAX }, (_, i) => {
            const u = by.get(team[i]);
            return u ? (
              <Tile patch={patch} u={u} slot go={go} />
            ) : (
              <span class="slot vacant" />
            );
          })}
        </div>
        <div class="tcount num">
          <span>{t("tftplan.count", { n: team.length })}</span>
          {team.length > 0 && (
            <span class="tact">
              <button type="button" class="lnk" onClick={copy}>
                {t(copied ? "list.copied" : "list.copy")}
              </button>
              <button type="button" class="lnk" onClick={() => save([])}>
                {t("tftplan.clear")}
              </button>
            </span>
          )}
        </div>
        {traits.length ? (
          traits.map((x) => {
            const on = x.lvl >= 0;
            return (
              <div
                class={`tr${on ? "" : " off"}`}
                style={{
                  "--tc": on ? STYLE[x.style] || "#888" : "transparent",
                }}
                title={
                  on
                    ? STYLE[x.style]
                      ? t(`tftplan.style.${x.style}`)
                      : ""
                    : t("tftplan.off")
                }
              >
                <span class="hex">
                  <img src={gameUrl(patch, x.icon)} alt="" />
                </span>
                <b class="num">{x.c}</b>
                <div class="tx">
                  <span>{x.x}</span>
                  <small class="num">
                    {x.mins.map((m, i) => (
                      <em class={i === x.lvl ? "on" : ""}>{m}</em>
                    ))}
                  </small>
                </div>
              </div>
            );
          })
        ) : (
          <p class="hint">{t("tftplan.hint")}</p>
        )}
      </div>
      <div class="pool">
        {pool.map((u) => (
          <Tile patch={patch} u={u} on={team.includes(u[0])} go={go} />
        ))}
      </div>
    </div>
  );
}

function View({ patch, toast }: { patch: string; toast: (m: string) => void }) {
  // Riot's locale for the UI language; en_us (English) where Riot has none, such as Dutch. An older
  // patch can lack the language's file (id_id.json up to 13.1, vi_vn.json up to 12.1): English then,
  // and the subtitle and lang attribute name the file that was read
  const want = riot() || "en_us";
  const [loc, setLoc] = useState(want);
  const [d, setD] = useState<TD | null>(null);
  const [err, setErr] = useState<unknown>(null);
  const [cost, setCost] = useState(0);
  useEffect(() => {
    const at = (l: string) => `/${P(patch)}/cdragon/tft/${l}.json`;
    const show = (c: Cached) => setD(c.d);
    load(patch, at(want), show)
      .catch((e) => {
        if (want === "en_us" || !(e instanceof HttpErr) || e.s !== 404) throw e;
        setLoc("en_us");
        return load(patch, at("en_us"), show);
      })
      .catch((e) => setErr(e));
  }, []);
  return (
    <Frame
      name="tftplan"
      title={t("tftplan.title")}
      sub={d && t("tftplan.sub", { n: d.set, f: `${loc}.json` })}
      tools={
        d && (
          <div class="tabs" role="tablist">
            {[0, 1, 2, 3, 4, 5].map((c) => (
              <button
                type="button"
                role="tab"
                aria-selected={cost === c}
                class={cost === c ? "on" : ""}
                onClick={() => setCost(c)}
              >
                {c ? (
                  <>
                    <i class="cdot" style={{ "--cc": COST[c] }} />
                    {c}
                  </>
                ) : (
                  t("tftplan.all")
                )}
              </button>
            ))}
          </div>
        )
      }
    >
      {d ? (
        <Plan
          patch={patch}
          d={d}
          cost={cost}
          toast={toast}
          lang={langOf(loc)}
        />
      ) : err ? (
        <Fail e={err} />
      ) : (
        <Wait />
      )}
    </Frame>
  );
}

export default async function mount({ route, toast }: IslandCtx) {
  const el = root("tftplan");
  await words();
  render(<View patch={route.patch} toast={toast} />, el);
}

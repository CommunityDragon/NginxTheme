// CDN link builder (?view=cdn): pick an endpoint of cdn.communitydragon.org, change its
// parameters from the link itself or the pick strip, preview the result and copy the link.
// Every pattern here was checked against the live CDN (200 for latest and full versions; pbe is
// not served). Images load lazily from latest, so browsing the view costs a handful of requests.
import type { JSX } from "preact";
import {
  brk,
  copies,
  type Dict,
  dict,
  fresh,
  Ic,
  Json,
  raw,
  type Tr,
  vx,
} from "../../components/kit";
import type { Ctx } from "../../core/ext/api";
import en from "./i18n/en.json";
import "./cdn.css";

const lazy = import.meta.glob<Dict>(["./i18n/*.json", "!./i18n/en.json"], {
  import: "default",
});

const CDN = "https://cdn.communitydragon.org/";
const CDNL = `${CDN}latest/`;
const V1 = "latest/plugins/rcp-be-lol-game-data/global/default/v1/";
const SPL = `latest/plugins/rcp-be-lol-game-data/global/default/assets/characters/ahri/skins/skin15/images/ahri_splash_`;

// [group, url parts after {patch}, MIME label, preview shape, same file on raw (default values)]
type Ep = [string, string, string, string, string?];
const EP: Record<string, Ep> = {
  square: [
    "champion",
    "champion/{champion}/square",
    "PNG",
    "small check",
    `${V1}champion-icons/103.png`,
  ],
  tile: [
    "champion",
    "champion/{champion}/tile/skin/{skin}",
    "JPEG",
    "sq",
    `${SPL}tile_15.jpg`,
  ],
  portrait: ["champion", "champion/{champion}/portrait", "JPEG", "tall"],
  centered: [
    "champion",
    "champion/{champion}/splash-art/centered/skin/{skin}",
    "JPEG",
    "wide",
    `${SPL}centered_15.jpg`,
  ],
  splash: [
    "champion",
    "champion/{champion}/splash-art/skin/{skin}",
    "JPEG",
    "wide",
    `${SPL}uncentered_15.jpg`,
  ],
  ability: [
    "champion",
    "champion/{champion}/ability-icon/{ability}",
    "PNG",
    "small check",
    "latest/game/assets/characters/ahri/hud/icons2d/icons_ahri_q.png",
  ],
  data: [
    "champion",
    "champion/{champion}/data",
    "JSON",
    "",
    `${V1}champions/103.json`,
  ],
  profile: [
    "account",
    "profile-icon/{id}",
    "JPEG",
    "small check",
    `${V1}profile-icons/29.jpg`,
  ],
};
const DEF = {
  patch: "latest",
  champion: "Ahri",
  skin: "15",
  ability: "q",
  id: "29",
};
type K = keyof typeof DEF;
// id, title, roles (from champions/<id>.json); every champion has four spells
const CH: Record<string, [number, string, string]> = {
  Ahri: [103, "the Nine-Tailed Fox", "mage,assassin"],
  Jinx: [222, "the Loose Cannon", "marksman"],
  Yasuo: [157, "the Unforgiven", "fighter,assassin"],
  Lux: [99, "the Lady of Luminosity", "mage,support"],
  Thresh: [412, "the Chain Warden", "support,tank"],
  Ekko: [245, "the Boy Who Shattered Time", "assassin,mage"],
};
// the first ten skins of each (all 200 on the CDN)
const SK: Record<string, string> = {
  Ahri: "0 1 3 4 5 14 15 27 28 42",
  Jinx: "0 1 2 3 4 12 13 20 29 37",
  Yasuo: "0 1 2 3 9 10 17 18 35 36",
  Lux: "0 1 2 3 4 5 6 7 8 14",
  Thresh: "0 1 2 3 4 5 6 13 14 15",
  Ekko: "0 1 2 3 11 12 19 28 36 45",
};
const OPTS: Record<K, string[]> = {
  patch: ["latest", "16.23.1", "16.22.1"],
  champion: Object.keys(CH),
  skin: [],
  ability: ["p", "q", "w", "e", "r"],
  id: ["29", "588", "4568", "5367", "6"],
};

let mounted = false;
export default async function mount(ctx: Ctx) {
  if (mounted) return;
  mounted = true;
  const t: Tr = await dict(en, lazy);
  const d = document;
  const V = { ...DEF };
  let cur = location.hash.slice(1) in EP ? location.hash.slice(1) : "centered";

  const opts = (k: K) => (k === "skin" ? SK[V.champion].split(" ") : OPTS[k]);
  const fill = (u: string, v: Record<string, string>) =>
    u.replace(/\{(\w+)\}/g, (_m, k: string) => v[k]);
  const img = (k: string) => CDNL + fill(EP[k][1], V);
  const optImg = (k: K, o: string) =>
    CDNL +
    (k === "champion"
      ? `champion/${o}/square`
      : k === "skin"
        ? `champion/${V.champion}/tile/skin/${o}`
        : k === "ability"
          ? `champion/${V.champion}/ability-icon/${o}`
          : `profile-icon/${o}`);
  const params = (k: string) =>
    [
      "patch",
      ...(EP[k][1].match(/\{\w+\}/g) || []).map((p) => p.slice(1, -1)),
    ] as K[];
  const isDef = () => (Object.keys(DEF) as K[]).every((k) => V[k] === DEF[k]);
  const lbl = (k: K, o: string) => (k === "champion" ? o : o.toUpperCase());

  const side = vx("div");
  // below 1240px main.css hides #side, so the same endpoints ride above the builder as a row of chips
  const eps = vx("nav", "eps");
  eps.setAttribute("aria-label", t("eps"));
  const wrap = vx("div", "cdnwrap");
  const pop = vx("div", "popv glass fp");
  pop.setAttribute("popover", "");
  pop.id = "cdnpop";
  d.getElementById("side")?.append(side);
  d.getElementById("center")?.append(eps, wrap);
  d.body.append(pop);
  copies(ctx, wrap);
  const [toSide, toEps, toWrap, toPop] = [side, eps, wrap, pop].map(fresh);

  const thumb = (k: string) =>
    EP[k][2] === "JSON" ? (
      <span class="ept ico">
        <Ic n="json" />
      </span>
    ) : (
      <img loading="lazy" class="ept" src={img(k)} alt="" />
    );
  const drawSide = () => {
    const h: JSX.Element[] = [];
    const c: JSX.Element[] = [];
    let g = "";
    for (const [k, e] of Object.entries(EP)) {
      if (e[0] !== g) {
        g = e[0];
        h.push(<div class="sh">{t(g)}</div>);
      }
      const on = k === cur;
      const cu = on ? "true" : undefined;
      h.push(
        <button
          type="button"
          class={on ? "si on" : "si"}
          data-ep={k}
          aria-current={cu}
        >
          {thumb(k)}
          <span class="t">{t(k)}</span>
          <span class="k">{e[2]}</span>
        </button>,
      );
      c.push(
        <button
          type="button"
          class={on ? "on" : undefined}
          data-ep={k}
          aria-current={cu}
        >
          {thumb(k)}
          {t(k)}
        </button>,
      );
    }
    toSide(
      <>
        {h}
        <div class="sh">{t("reference")}</div>
        <a class="si" href="?view=docs">
          <span class="ept ico">
            <Ic n="book" />
          </span>
          <span class="t">{t("docs")}</span>
        </a>
      </>,
    );
    // keep the row where it was scrolled, and bring the current chip into view when it sits outside
    const x = eps.scrollLeft;
    toEps(c);
    eps.scrollLeft = x;
    const o = eps.querySelector<HTMLElement>(".on");
    if (o && eps.clientWidth) {
      const l = o.offsetLeft;
      if (l < x || l + o.offsetWidth > x + eps.clientWidth)
        eps.scrollLeft = l - (eps.clientWidth - o.offsetWidth) / 2;
    }
  };

  const drawCenter = () => {
    const e = EP[cur];
    const ps = params(cur);
    const json = e[2] === "JSON";
    const url = CDN + fill(`{patch}/${e[1]}`, V);
    const path = `{patch}/${e[1]}`.split("/").flatMap((p, i) => {
      const m = p.match(/^\{(\w+)\}$/);
      const s = m ? (
        <button
          type="button"
          class="uv"
          data-fp={m[1]}
          aria-haspopup="true"
          aria-expanded="false"
          title={t("change", { p: t(`p_${m[1]}`) })}
        >
          {V[m[1] as K]}
        </button>
      ) : (
        p
      );
      return i ? [<span class="sl">/</span>, <wbr />, s] : [s];
    });
    const c = CH[V.champion];
    const prev = json ? (
      <Json
        src={`{\n  "id": ${c[0]},\n  "name": "${V.champion}",\n  "alias": "${V.champion}",\n  "title": "${c[1]}",\n  "roles": [${c[2]
          .split(",")
          .map((r) => `"${r}"`)
          .join(", ")}],\n  "spells": [ … ],\n  "skins": [ … ]\n}`}
      />
    ) : (
      <>
        <img src={img(cur)} alt={`${V.champion}, ${t(cur)}`} />
        <span class="badge">
          {[
            ps.includes("id") ? t("iconN", { n: V.id }) : V.champion,
            ps.includes("skin") ? t("skinN", { n: V.skin }) : "",
            ps.includes("ability") ? V.ability.toUpperCase() : "",
          ]
            .filter(Boolean)
            .join(", ")}
        </span>
      </>
    );
    const pk: K = ps.includes("skin")
      ? "skin"
      : ps.includes("ability")
        ? "ability"
        : ps.includes("id")
          ? "id"
          : "champion";
    const pkl =
      pk === "skin"
        ? t("skins", { c: V.champion })
        : t(
            pk === "id"
              ? "icons"
              : pk === "ability"
                ? "abilities"
                : "champions",
          );
    const same = e[4] && isDef() ? e[4] : "";
    // the pattern with a break chance after each "/" and its parameters in bold
    const pat = `{patch}/${e[1]}`
      .split(/(\{\w+\})/)
      .flatMap((x, i) => (i % 2 ? <b>{x}</b> : brk(x, /\//g)));
    toWrap(
      <>
        <div class="cdnhead">
          <div>
            <h2>{t(cur)}</h2>
            <p>{t(`${cur}D`)}</p>
          </div>
          <span class="kindtag">{e[2]}</span>
        </div>
        <div class="urlbar">
          <div class="u">
            <span class="host">
              {"https://"}
              <wbr />
              cdn.communitydragon.org
            </span>
            <span class="sl">/</span>
            {path}
          </div>
          <span class="acts">
            <button type="button" class="btn primary" data-copy={url}>
              <Ic n="copy" c="sm" />
              {t("copy")}
            </button>
            <a
              class="btn"
              href={json ? url : img(cur)}
              target="_blank"
              rel="noopener"
            >
              <Ic n="ext" c="sm" />
              {t("open")}
            </a>
          </span>
        </div>
        <div class={`cdnpv ${e[3]}`}>{prev}</div>
        {json ? null : (
          <div class="picks">
            <div class="lb">
              {pkl}
              <small>{t("pick")}</small>
            </div>
            <div class="strip">
              {opts(pk).map((o) => (
                <button
                  type="button"
                  class={V[pk] === o ? "on" : ""}
                  data-set={`${pk}=${o}`}
                  aria-pressed={V[pk] === o}
                  aria-label={`${t(`p_${pk}`)} ${o}`}
                >
                  <img loading="lazy" src={optImg(pk, o)} alt="" />
                  {lbl(pk, o)}
                </button>
              ))}
            </div>
          </div>
        )}
        {same ? (
          <div class="samefile">
            <Ic n="folder" c="sm" />
            <span>{t("same")}</span>
            <a href={`/lol/${same}`} title={same}>
              {brk(same.length > 64 ? `…${same.slice(-63)}` : same, /\//g)}
            </a>
          </div>
        ) : null}
        <section class="cdnref">
          <h3>{t("pattern")}</h3>
          <code class="patl">/{pat}</code>
          <h3>{t("params")}</h3>
          <dl>
            {ps.flatMap((p) => [<dt>{p}</dt>, <dd {...raw(t(`d_${p}`))} />])}
          </dl>
          <p class="hint">{json ? t("json") : t("img", { k: e[2] })}</p>
        </section>
      </>,
    );
  };

  const draw = () => {
    drawSide();
    drawCenter();
  };

  // ---- parameter popover (our own [popover], placed under the underlined value)
  let pb: HTMLElement | null = null;
  let shut: [HTMLElement | null, number] = [null, 0]; // light dismiss fires before the button's click
  const openPop = (b: HTMLElement) => {
    const k = b.dataset.fp as K;
    toPop(
      k === "patch" ? (
        <>
          <div class="lbl">{t("p_patch")}</div>
          {OPTS.patch.map((o) => (
            <a
              // biome-ignore lint/a11y/useValidAnchor: a menu item in the popover's link style; the click sets the value
              href="#"
              class={V.patch === o ? "on" : ""}
              data-set={`patch=${o}`}
            >
              <span class="tx">
                {o}
                <small>{t(o === "latest" ? "latest" : "fixed")}</small>
              </span>
            </a>
          ))}
        </>
      ) : (
        <>
          <div class="lbl">{t(`p_${k}`)}</div>
          <div class="opts">
            {opts(k).map((o) => (
              // biome-ignore lint/a11y/useValidAnchor: as above
              <a href="#" class={V[k] === o ? "on" : ""} data-set={`${k}=${o}`}>
                <img loading="lazy" src={optImg(k, o)} alt="" />
                {lbl(k, o)}
              </a>
            ))}
          </div>
        </>
      ),
    );
    pop.classList.toggle("fp", k !== "patch");
    pb = b;
    pop.showPopover();
    const a = b.getBoundingClientRect();
    const w = pop.offsetWidth;
    pop.style.top = `${a.bottom + 8}px`;
    pop.style.left = `${Math.max(8, Math.min(a.left, innerWidth - w - 8))}px`;
    b.setAttribute("aria-expanded", "true");
  };
  pop.addEventListener("toggle", (e) => {
    if ((e as ToggleEvent).newState === "closed") {
      pb?.setAttribute("aria-expanded", "false");
      shut = [pb, performance.now()];
      pb = null;
    }
  });

  const set = (s: string) => {
    const [k, v] = s.split("=") as [K, string];
    V[k] = v;
    if (k === "champion" && !SK[v].split(" ").includes(V.skin)) V.skin = "0";
    if (pop.matches(":popover-open")) pop.hidePopover();
    draw();
  };

  const onClick = (e: Event) => {
    const el = (e.target as Element).closest<HTMLElement>(
      "[data-ep],[data-fp],[data-set]",
    );
    if (!el) return;
    const ds = el.dataset;
    if (ds.ep) {
      // a chip is already at the top of the builder; scrolling to #center would tuck the row under the
      // header (asked before draw, which replaces the chip)
      const chip = eps.contains(el);
      cur = ds.ep;
      history.replaceState(null, "", `#${cur}`);
      draw();
      if (!chip)
        d.getElementById("center")?.scrollIntoView({ block: "nearest" });
    } else if (ds.fp) {
      const same =
        pb === el || (shut[0] === el && performance.now() - shut[1] < 400);
      if (pop.matches(":popover-open")) pop.hidePopover();
      if (!same) openPop(el);
    } else if (ds.set) {
      e.preventDefault();
      set(ds.set);
    }
  };
  for (const r of [side, eps, wrap, pop]) r.addEventListener("click", onClick);
  addEventListener("hashchange", () => {
    const k = location.hash.slice(1);
    if (k in EP && k !== cur) {
      cur = k;
      draw();
    }
  });
  draw();
}

// CDN link builder (?view=cdn): pick an endpoint of cdn.communitydragon.org, change its
// parameters from the link itself or the pick strip, preview the result and copy the link.
// Images load lazily from latest, so browsing the view costs a handful of requests. The endpoints
// and sample values are in state/endpoints.ts.
import { connectCopyButtons } from "../../lib/clipboard";
import { type Dict, loadStrings, type Translate } from "../../lib/dict";
import { freshRenderer, viewContainer } from "../../lib/render";
import "../../styles/tool-views.css";
import type { Ctx } from "../../core/ext/api";
import { EndpointChips } from "./components/endpoint-chips";
import { EndpointHeader } from "./components/endpoint-header";
import { EndpointPreview } from "./components/endpoint-preview";
import { EndpointReference } from "./components/endpoint-reference";
import { ParameterMenu } from "./components/parameter-menu";
import { PickStrip } from "./components/pick-strip";
import { SameFile } from "./components/same-file";
import { SideList } from "./components/side-list";
import { UrlBar } from "./components/url-bar";
import en from "./i18n/en.json";
import { CDN, DEFAULTS, ENDPOINTS, type Param, SKINS } from "./state/endpoints";
import { fill, imageOf, isDefault, paramsOf, pickedParam } from "./state/values";
import "./cdn.css";

const lazy = import.meta.glob<Dict>(["./i18n/*.json", "!./i18n/en.json"], {
  import: "default",
});

let mounted = false;
export default async function mount(ctx: Ctx) {
  if (mounted) return;
  mounted = true;
  const t: Translate = await loadStrings(en, lazy);
  const d = document;
  const V = { ...DEFAULTS };
  let cur = location.hash.slice(1) in ENDPOINTS ? location.hash.slice(1) : "centered";
  const image = (k: string) => imageOf(V, k);

  const side = viewContainer("div");
  // below 1240px main.css hides #side, so the same endpoints ride above the builder as a row of
  // chips
  const eps = viewContainer("nav", "cdn-chips");
  eps.setAttribute("aria-label", t("eps"));
  const wrap = viewContainer("div", "cdn-builder");
  const pop = viewContainer("div", "popv glass cdn-picker");
  pop.setAttribute("popover", "");
  pop.id = "cdnpop";
  d.getElementById("side")?.append(side);
  d.getElementById("center")?.append(eps, wrap);
  d.body.append(pop);
  connectCopyButtons(ctx, wrap);
  const [toSide, toEps, toWrap, toPop] = [side, eps, wrap, pop].map(freshRenderer);

  const drawSide = () => {
    toSide(<SideList t={t} current={cur} image={image} />);
    // keep the row where it was scrolled, and bring the current chip into view when it sits outside
    const x = eps.scrollLeft;
    toEps(<EndpointChips t={t} current={cur} image={image} />);
    eps.scrollLeft = x;
    const o = eps.querySelector<HTMLElement>(".on");
    if (o && eps.clientWidth) {
      const l = o.offsetLeft;
      if (l < x || l + o.offsetWidth > x + eps.clientWidth)
        eps.scrollLeft = l - (eps.clientWidth - o.offsetWidth) / 2;
    }
  };

  const drawCenter = () => {
    const e = ENDPOINTS[cur];
    const params = paramsOf(cur);
    const json = e[2] === "JSON";
    const pattern = `{patch}/${e[1]}`;
    const url = CDN + fill(pattern, V);
    const same = e[4] && isDefault(V) ? e[4] : "";
    toWrap(
      <>
        <EndpointHeader t={t} endpoint={cur} kind={e[2]} />
        <UrlBar t={t} pattern={pattern} values={V} url={url} open={json ? url : image(cur)} />
        <EndpointPreview
          t={t}
          endpoint={cur}
          shape={e[3]}
          json={json}
          src={image(cur)}
          params={params}
          values={V}
        />
        {json ? null : <PickStrip t={t} param={pickedParam(params)} values={V} />}
        {same ? <SameFile t={t} path={same} /> : null}
        <EndpointReference t={t} pattern={pattern} params={params} kind={e[2]} />
      </>,
    );
  };

  const draw = () => {
    drawSide();
    drawCenter();
  };

  // ---- parameter popover (our own [popover], placed under the underlined value)
  let pb: HTMLElement | null = null;
  // light dismiss fires before the button's click
  let shut: [HTMLElement | null, number] = [null, 0];
  const openPop = (b: HTMLElement) => {
    const k = b.dataset.fp as Param;
    toPop(<ParameterMenu t={t} param={k} values={V} />);
    pop.classList.toggle("cdn-picker", k !== "patch");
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
    const [k, v] = s.split("=") as [Param, string];
    V[k] = v;
    if (k === "champion" && !SKINS[v].split(" ").includes(V.skin)) V.skin = "0";
    if (pop.matches(":popover-open")) pop.hidePopover();
    draw();
  };

  const onClick = (e: Event) => {
    const el = (e.target as Element).closest<HTMLElement>("[data-ep],[data-fp],[data-set]");
    if (!el) return;
    const ds = el.dataset;
    if (ds.ep) {
      // a chip is already at the top of the builder; scrolling to #center would tuck the row under
      // the header (asked before draw, which replaces the chip)
      const chip = eps.contains(el);
      cur = ds.ep;
      history.replaceState(null, "", `#${cur}`);
      draw();
      if (!chip) d.getElementById("center")?.scrollIntoView({ block: "nearest" });
    } else if (ds.fp) {
      const same = pb === el || (shut[0] === el && performance.now() - shut[1] < 400);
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
    if (k in ENDPOINTS && k !== cur) {
      cur = k;
      draw();
    }
  });
  draw();
}

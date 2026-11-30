// CDN link builder (?view=cdn): pick an endpoint of cdn.communitydragon.org, change its
// parameters from the link itself or the pick strip, preview the result and copy the link.
// Images load lazily from latest, so browsing the view costs a handful of requests. The endpoints
// and sample values are in state/endpoints.ts.
//
// mount() sets up, in order:
// 1. the picked values (the defaults) and the endpoint (from the hash, else "centered");
// 2. the side list in #side, the chips and the builder in #center, the parameter popover in body;
// 3. the drawing of the side list, the chips and the builder;
// 4. the parameter popover, opened under the value pressed;
// 5. the clicks (endpoint, parameter, picked value) and hashchange;
// 6. draws it all.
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

const lazyDictionaries = import.meta.glob<Dict>(["./i18n/*.json", "!./i18n/en.json"], {
  import: "default",
});

let mounted = false;
/** shows the CDN link builder, once per page load */
export default async function mount(ctx: Ctx) {
  if (mounted) return;
  mounted = true;
  const t: Translate = await loadStrings(en, lazyDictionaries);
  const doc = document;
  const selection = { ...DEFAULTS };
  let current = location.hash.slice(1) in ENDPOINTS ? location.hash.slice(1) : "centered";
  const image = (name: string) => imageOf(selection, name);

  const side = viewContainer("div");
  // below 1240px main.css hides #side, so the same endpoints ride above the builder as a row of
  // chips
  const chips = viewContainer("nav", "cdn-chips");
  chips.setAttribute("aria-label", t("eps"));
  const builder = viewContainer("div", "cdn-builder");
  const popover = viewContainer("div", "popover-menu glass cdn-picker");
  popover.setAttribute("popover", "");
  popover.id = "cdnpop";
  doc.getElementById("side")?.append(side);
  doc.getElementById("center")?.append(chips, builder);
  doc.body.append(popover);
  connectCopyButtons(ctx, builder);
  const [toSide, toChips, toBuilder, toPopover] = [side, chips, builder, popover].map(
    freshRenderer,
  );

  const drawSide = () => {
    toSide(<SideList t={t} current={current} image={image} />);
    // keep the row where it was scrolled, and bring the current chip into view when it sits outside
    const scrolled = chips.scrollLeft;
    toChips(<EndpointChips t={t} current={current} image={image} />);
    chips.scrollLeft = scrolled;
    const currentChip = chips.querySelector<HTMLElement>(".on");
    if (currentChip && chips.clientWidth) {
      const chipLeft = currentChip.offsetLeft;
      if (chipLeft < scrolled || chipLeft + currentChip.offsetWidth > scrolled + chips.clientWidth)
        chips.scrollLeft = chipLeft - (chips.clientWidth - currentChip.offsetWidth) / 2;
    }
  };

  const drawCenter = () => {
    const spec = ENDPOINTS[current];
    const params = paramsOf(current);
    const isJson = spec[2] === "JSON";
    const pattern = `{patch}/${spec[1]}`;
    const url = CDN + fill(pattern, selection);
    const rawPath = spec[4] && isDefault(selection) ? spec[4] : "";
    toBuilder(
      <>
        <EndpointHeader t={t} endpoint={current} kind={spec[2]} />
        <UrlBar
          t={t}
          pattern={pattern}
          values={selection}
          url={url}
          open={isJson ? url : image(current)}
        />
        <EndpointPreview
          t={t}
          endpoint={current}
          shape={spec[3]}
          isJson={isJson}
          src={image(current)}
          params={params}
          values={selection}
        />
        {isJson ? null : <PickStrip t={t} param={pickedParam(params)} values={selection} />}
        {rawPath ? <SameFile t={t} path={rawPath} /> : null}
        <EndpointReference t={t} pattern={pattern} params={params} kind={spec[2]} />
      </>,
    );
  };

  const draw = () => {
    drawSide();
    drawCenter();
  };

  // ---- parameter popover (our own [popover], placed under the underlined value)
  let openedBy: HTMLElement | null = null;
  // light dismiss fires before the button's click
  let lastClosed: [HTMLElement | null, number] = [null, 0];
  const openPopover = (button: HTMLElement) => {
    const param = button.dataset.fp as Param;
    toPopover(<ParameterMenu t={t} param={param} values={selection} />);
    popover.classList.toggle("cdn-picker", param !== "patch");
    openedBy = button;
    popover.showPopover();
    const rect = button.getBoundingClientRect();
    const w = popover.offsetWidth;
    popover.style.top = `${rect.bottom + 8}px`;
    popover.style.left = `${Math.max(8, Math.min(rect.left, innerWidth - w - 8))}px`;
    button.setAttribute("aria-expanded", "true");
  };
  popover.addEventListener("toggle", (e) => {
    if ((e as ToggleEvent).newState === "closed") {
      openedBy?.setAttribute("aria-expanded", "false");
      lastClosed = [openedBy, performance.now()];
      openedBy = null;
    }
  });

  const setValue = (assignment: string) => {
    const [param, value] = assignment.split("=") as [Param, string];
    selection[param] = value;
    if (param === "champion" && !SKINS[value].split(" ").includes(selection.skin))
      selection.skin = "0";
    if (popover.matches(":popover-open")) popover.hidePopover();
    draw();
  };

  const onClick = (e: Event) => {
    const target = (e.target as Element).closest<HTMLElement>("[data-ep],[data-fp],[data-set]");
    if (!target) return;
    const data = target.dataset;
    if (data.ep) {
      // a chip is already at the top of the builder; scrolling to #center would tuck the row under
      // the header (asked before draw, which replaces the chip)
      const fromChip = chips.contains(target);
      current = data.ep;
      history.replaceState(null, "", `#${current}`);
      draw();
      if (!fromChip) doc.getElementById("center")?.scrollIntoView({ block: "nearest" });
    } else if (data.fp) {
      const reopened =
        openedBy === target ||
        (lastClosed[0] === target && performance.now() - lastClosed[1] < 400);
      if (popover.matches(":popover-open")) popover.hidePopover();
      if (!reopened) openPopover(target);
    } else if (data.set) {
      e.preventDefault();
      setValue(data.set);
    }
  };
  for (const container of [side, chips, builder, popover])
    container.addEventListener("click", onClick);
  addEventListener("hashchange", () => {
    const endpoint = location.hash.slice(1);
    if (endpoint in ENDPOINTS && endpoint !== current) {
      current = endpoint;
      draw();
    }
  });
  draw();
}

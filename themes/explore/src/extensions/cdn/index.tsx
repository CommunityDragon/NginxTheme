// CDN link builder (?view=cdn): pick an endpoint of cdn.communitydragon.org, change its
// parameters from the link itself or the pick strip, preview the result and copy the link.
// Images load lazily from latest, so browsing the view costs a handful of requests. The endpoints
// and sample values are in state/endpoints.ts.
//
// mount() sets up, in order:
// 1. the side list in #side, the chips and the builder in #center, the parameter popover in body;
// 2. the picked values (the defaults) and the endpoint (from the hash, else "centered");
// 3. the parameter popover's closing, the clicks (endpoint, parameter, picked value) and
//    hashchange;
// 4. draws it all.
import { connectCopyButtons } from "../../lib/clipboard";
import { type Dict, loadStrings, type Translate } from "../../lib/dict";
import { freshRenderer, viewContainer } from "../../lib/render";
import "../../styles/tool-views.css";
import type { Ctx } from "../../core/ext/api";
import { EndpointChips } from "./components/EndpointChips";
import { EndpointHeader } from "./components/EndpointHeader";
import { EndpointPreview } from "./components/EndpointPreview";
import { EndpointReference } from "./components/EndpointReference";
import { ParameterMenu } from "./components/ParameterMenu";
import { PickStrip } from "./components/PickStrip";
import { SameFile } from "./components/SameFile";
import { SideList } from "./components/SideList";
import { UrlBar } from "./components/UrlBar";
import en from "./i18n/en.json";
import { CDN, DEFAULTS, ENDPOINTS, type Param, SKINS, type Values } from "./state/endpoints";
import { fill, imageOf, isDefault, paramsOf, pickedParam } from "./state/values";
import "./cdn.css";

const lazyDictionaries = import.meta.glob<Dict>(["./i18n/*.json", "!./i18n/en.json"], {
  import: "default",
});

/** the popover's gap under the value pressed, and its least distance from the window's edges */
const POPOVER_GAP = 8;
/** a press on a value this soon after its popover closed is the press that closed it (light
 *  dismiss fires before the button's click), so it does not reopen it */
const SAME_PRESS_MS = 400;

type Renderer = ReturnType<typeof freshRenderer>;

/** where the builder draws */
interface Frame {
  /** the endpoints, in #side */
  side: HTMLElement;
  /** the same endpoints as a row of chips above the builder */
  chips: HTMLElement;
  /** the builder, in #center */
  builder: HTMLElement;
  /** the parameter popover (#cdnpop), in body */
  popover: HTMLElement;
  toSide: Renderer;
  toChips: Renderer;
  toBuilder: Renderer;
  toPopover: Renderer;
}

/** the builder's strings, its boxes and what is picked */
interface Builder {
  t: Translate;
  frame: Frame;
  /** the picked values */
  selection: Values;
  /** the endpoint shown */
  current: string;
  /** the value whose popover is open */
  openedBy: HTMLElement | null;
  /** the value whose popover closed last, and when */
  lastClosed: [HTMLElement | null, number];
}

let mounted = false;

/** shows the CDN link builder, once per page load */
export default async function mount(ctx: Ctx) {
  if (mounted) {
    return;
  }
  mounted = true;
  const t: Translate = await loadStrings(en, lazyDictionaries);
  const frame = buildFrame(t);
  connectCopyButtons(ctx, frame.builder);
  const view: Builder = {
    t,
    frame,
    selection: { ...DEFAULTS },
    current: endpointInHash() ?? "centered",
    openedBy: null,
    lastClosed: [null, 0],
  };

  frame.popover.addEventListener("toggle", (e) => onPopoverToggle(view, e as ToggleEvent));
  const onClick = (e: Event) => onBuilderClick(view, e);
  for (const container of [frame.side, frame.chips, frame.builder, frame.popover]) {
    container.addEventListener("click", onClick);
  }
  addEventListener("hashchange", () => followHash(view));
  draw(view);
}

/** the builder's boxes, put in place, with a renderer for each */
function buildFrame(t: Translate): Frame {
  const side = viewContainer("div");
  // below 1240px main.css hides #side, so the same endpoints ride above the builder as a row of
  // chips
  const chips = viewContainer("nav", "cdn-chips");
  chips.setAttribute("aria-label", t("eps"));
  const builder = viewContainer("div", "cdn-builder");
  const popover = viewContainer("div", "popover-menu glass cdn-picker");
  popover.setAttribute("popover", "");
  popover.id = "cdnpop";

  document.getElementById("side")?.append(side);
  document.getElementById("center")?.append(chips, builder);
  document.body.append(popover);
  const [toSide, toChips, toBuilder, toPopover] = [side, chips, builder, popover].map(
    freshRenderer,
  );
  return { side, chips, builder, popover, toSide, toChips, toBuilder, toPopover };
}

/** the endpoint the hash names, if it names one */
function endpointInHash() {
  const endpoint = location.hash.slice(1);
  return endpoint in ENDPOINTS ? endpoint : undefined;
}

/** a closed popover marks its value collapsed and remembers it, for the click that closed it */
function onPopoverToggle(view: Builder, event: ToggleEvent) {
  if (event.newState !== "closed") {
    return;
  }
  view.openedBy?.setAttribute("aria-expanded", "false");
  view.lastClosed = [view.openedBy, performance.now()];
  view.openedBy = null;
}

/** a press on an endpoint, on a parameter's value in the link or on a value to pick */
function onBuilderClick(view: Builder, event: Event) {
  const target = (event.target as Element).closest<HTMLElement>("[data-ep],[data-fp],[data-set]");
  if (!target) {
    return;
  }
  const data = target.dataset;
  if (data.ep) {
    showEndpoint(view, target, data.ep);
  } else if (data.fp) {
    togglePopover(view, target);
  } else if (data.set) {
    event.preventDefault();
    setValue(view, data.set);
  }
}

/** shows the endpoint pressed and names it in the hash */
function showEndpoint(view: Builder, pressed: HTMLElement, endpoint: string) {
  // a chip is already at the top of the builder; scrolling to #center would tuck the row under
  // the header (asked before draw, which replaces the chip)
  const fromChip = view.frame.chips.contains(pressed);
  view.current = endpoint;
  history.replaceState(null, "", `#${view.current}`);
  draw(view);
  if (!fromChip) {
    document.getElementById("center")?.scrollIntoView({ block: "nearest" });
  }
}

/** opens the popover of the value pressed, or only closes it when it is that value's own */
function togglePopover(view: Builder, value: HTMLElement) {
  const isOwn = view.openedBy === value || closedJustNow(view.lastClosed, value);
  closePopover(view.frame.popover);
  if (!isOwn) {
    openPopover(view, value);
  }
}

/** whether the popover of this value closed a moment ago */
function closedJustNow([closedBy, closedAt]: [HTMLElement | null, number], value: HTMLElement) {
  return closedBy === value && performance.now() - closedAt < SAME_PRESS_MS;
}

function closePopover(popover: HTMLElement) {
  if (popover.matches(":popover-open")) {
    popover.hidePopover();
  }
}

/** our own [popover], placed under the underlined value */
function openPopover(view: Builder, value: HTMLElement) {
  const { popover, toPopover } = view.frame;
  const param = value.dataset.fp as Param;
  toPopover(<ParameterMenu t={view.t} param={param} values={view.selection} />);
  popover.classList.toggle("cdn-picker", param !== "patch");
  view.openedBy = value;
  popover.showPopover();

  const rect = value.getBoundingClientRect();
  const rightmost = innerWidth - popover.offsetWidth - POPOVER_GAP;
  popover.style.top = `${rect.bottom + POPOVER_GAP}px`;
  popover.style.left = `${Math.max(POPOVER_GAP, Math.min(rect.left, rightmost))}px`;
  value.setAttribute("aria-expanded", "true");
}

/** picks a value ("param=value"); a champion without the picked skin starts at its base skin */
function setValue(view: Builder, assignment: string) {
  const [param, value] = assignment.split("=") as [Param, string];
  const { selection } = view;
  selection[param] = value;
  if (param === "champion" && !SKINS[value].split(" ").includes(selection.skin)) {
    selection.skin = "0";
  }
  closePopover(view.frame.popover);
  draw(view);
}

/** a hash naming another endpoint shows it */
function followHash(view: Builder) {
  const endpoint = endpointInHash();
  if (endpoint !== undefined && endpoint !== view.current) {
    view.current = endpoint;
    draw(view);
  }
}

function draw(view: Builder) {
  drawSide(view);
  drawCenter(view);
}

/** the endpoints in #side and as chips */
function drawSide({ t, frame, selection, current }: Builder) {
  const image = (endpoint: string) => imageOf(selection, endpoint);
  frame.toSide(<SideList t={t} current={current} image={image} />);
  // keep the row where it was scrolled, and bring the current chip into view when it sits outside
  const scrolled = frame.chips.scrollLeft;
  frame.toChips(<EndpointChips t={t} current={current} image={image} />);
  frame.chips.scrollLeft = scrolled;
  centerCurrentChip(frame.chips, scrolled);
}

function centerCurrentChip(chips: HTMLElement, scrolled: number) {
  const currentChip = chips.querySelector<HTMLElement>(".on");
  if (!currentChip || chips.clientWidth === 0) {
    return;
  }
  const chipLeft = currentChip.offsetLeft;
  const chipRight = chipLeft + currentChip.offsetWidth;
  const isOutside = chipLeft < scrolled || chipRight > scrolled + chips.clientWidth;
  if (isOutside) {
    chips.scrollLeft = chipLeft - (chips.clientWidth - currentChip.offsetWidth) / 2;
  }
}

/** the builder for the endpoint shown: its link, preview, pick strip, raw file and reference */
function drawCenter({ t, frame, selection, current }: Builder) {
  const [, path, kind, shape, rawPath] = ENDPOINTS[current];
  const params = paramsOf(current);
  const isJson = kind === "JSON";
  const pattern = `{patch}/${path}`;
  const url = CDN + fill(pattern, selection);
  const image = imageOf(selection, current);
  // the "same file on raw" link holds only for the default values
  const sameFile = rawPath && isDefault(selection) ? rawPath : "";

  frame.toBuilder(
    <>
      <EndpointHeader t={t} endpoint={current} kind={kind} />
      <UrlBar t={t} pattern={pattern} values={selection} url={url} open={isJson ? url : image} />
      <EndpointPreview
        t={t}
        endpoint={current}
        shape={shape}
        isJson={isJson}
        src={image}
        params={params}
        values={selection}
      />
      {isJson ? null : <PickStrip t={t} param={pickedParam(params)} values={selection} />}
      {sameFile ? <SameFile t={t} path={sameFile} /> : null}
      <EndpointReference t={t} pattern={pattern} params={params} kind={kind} />
    </>,
  );
}

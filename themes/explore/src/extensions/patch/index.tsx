// The patch crumb's popover: the same folder in the other channel, recent patches (from the feed
// extension's cache, cd.feed) and All patches. Filled on every open; if the first press already
// opened it before this chunk arrived, it is filled at mount.
//
// mount() sets up, in order:
// 1. claims the recent patches' box (the patch.recent place, #ppRecent);
// 2. fills the popover on every open (beforetoggle);
// 3. fills it now when it is already open.
import type { Ctx } from "../../core/ext/api";

/** the most recent patches listed */
const RECENT_SHOWN = 4;
/** a patch folder's name ("14.2") */
const PATCH_NAME = /^\d+\.\d+$/;

/** where the popover's links point */
interface LinkBase {
  CD: CDGlobal;
  /** the game root ("/lol") */
  root: string;
  /** the channel's index in the path: under a game root (/lol/latest/…) the second segment */
  channelIndex: number;
  /** the path below the channel, with its "/" ("" at the channel itself) */
  subPath: string;
}

/** fills the patch popover, now and on every open */
export default function mount({ CD, claim, signal }: Ctx) {
  const popover = document.getElementById("patchpop");
  if (!popover) {
    return;
  }

  const recentBox = claim("patch.recent");
  popover.addEventListener(
    "beforetoggle",
    (e) => {
      if ((e as ToggleEvent).newState === "open") {
        fillPopover(CD, popover, recentBox);
      }
    },
    { signal },
  );
  if (popover.matches(":popover-open")) {
    fillPopover(CD, popover, recentBox);
  }
}

/** points the channel links and All patches at this folder, and lists the recent patches */
function fillPopover(CD: CDGlobal, popover: HTMLElement, box: HTMLElement) {
  const base = linkBaseOf(CD);
  for (const anchor of popover.querySelectorAll<HTMLAnchorElement>("[data-pc]")) {
    pointAt(base, anchor, anchor.dataset.pc as string);
  }
  const all = popover.querySelector<HTMLAnchorElement>("[data-all]");
  if (all) {
    all.href = `${base.root}/`;
  }

  const recentPatches = storedRecentPatches(CD);
  // the feed's patches are League's
  if (recentPatches.length === 0 || CD.game !== "lol") {
    return;
  }
  box.replaceChildren(
    makeElement("div", "gap"),
    makeElement("div", "popover-menu__label", CD.t("land.recent", "Recent updates")),
    ...recentPatches
      .slice(0, RECENT_SHOWN)
      .map(([patch, releasedAt]) => recentLink(base, patch, releasedAt)),
    makeElement("div", "gap"),
  );
}

/** the links' base for the folder shown */
function linkBaseOf(CD: CDGlobal): LinkBase {
  const channelIndex = CD.gameRoot ? 1 : 0;
  const rest = CD.segments
    .slice(channelIndex + 1)
    .map(encodeURIComponent)
    .join("/");
  return {
    CD,
    root: `/${CD.gameRoot || "lol"}`,
    channelIndex,
    subPath: rest ? `${rest}/` : "",
  };
}

/** the anchor goes to this folder in channel (a patch is one too), marked when it is the one shown */
function pointAt(base: LinkBase, anchor: HTMLAnchorElement, channel: string) {
  anchor.href = `${base.root}/${channel}/${base.subPath}`;
  anchor.classList.toggle("on", channel === base.CD.segments[base.channelIndex]);
}

/** recent patch folders and their release dates, cached by the feed extension on the home page
 *  (cd.feed); none when it is missing or unreadable */
function storedRecentPatches(CD: CDGlobal): [string, number][] {
  try {
    return (JSON.parse(CD.getStored("cd.feed") || "{}").p || []).filter(
      (patchEntry: [string, number]) => PATCH_NAME.test(patchEntry[0]),
    );
  } catch {
    return [];
  }
}

/** an element with its class and text */
function makeElement(tag: string, className: string, text = "") {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  return element;
}

/** a recent patch's link: its name and its release day */
function recentLink(base: LinkBase, patch: string, releasedAt: number) {
  const anchor = makeElement("a", "") as HTMLAnchorElement;
  pointAt(base, anchor, patch);
  anchor.append(
    makeElement("span", "tx", patch),
    makeElement("span", "v", releaseDay(base.CD, releasedAt)),
  );
  return anchor;
}

/** the release day, short ("12 Sep"; English as en-GB, and never "Sept") */
function releaseDay(CD: CDGlobal, releasedAt: number) {
  const locale = CD.lang === "en" ? "en-GB" : CD.lang;
  return new Date(releasedAt)
    .toLocaleDateString(locale, { day: "numeric", month: "short" })
    .replace(/\bSept\b(?!\.)/, "Sep");
}

// Not found page (404.html, nginx's error_page for every missing URL). Shows the requested address
// with the missing part marked, and points "Closest folder" at the deepest parent that exists.
//
// Hook: before probing, it asks `notFound:closest` (detail: the decoded path segments). A provider
// that knows better answers with a folder path ("/a/b/"); the first answer is used as it is.
//
// mount() sets up, in order:
// 1. the parent folder as "Closest folder" (boot already shows it);
// 2. a hook provider's answer, if any;
// 3. else a probe of the address's parents, deepest first, marking what is missing.

import type { Ctx } from "../../core/ext/api";
import { NOT_FOUND_CLOSEST_HOOK } from "../../lib/events";

/** the most parents probed: a typo is usually in the last segment */
const MAX_PROBES = 8;

/** the requested address and the page parts that show it */
interface Address {
  /** the address's decoded path segments */
  segments: string[];
  /** whether the address ends with "/" */
  endsWithSlash: boolean;
  /** the address as shown, missing part marked (#nfPath) */
  addressBox: HTMLElement | null;
  /** "Closest folder" (#nfUp) */
  upLink: HTMLAnchorElement | null;
}

/** points "Closest folder" at the deepest parent that exists */
export default async function mount(ctx: Ctx) {
  const segments = ctx.CD.segments;
  const address: Address = {
    segments,
    endsWithSlash: location.pathname.endsWith("/"),
    addressBox: document.getElementById("nfPath"),
    upLink: document.getElementById("nfUp") as HTMLAnchorElement | null,
  };
  // boot (CD.fillHero) already shows the parent folder and labels the search button, so the first
  // paint is final; only a probe answer that differs from the parent folder changes the address.
  pointUpLink(address, folderUrl(segments, Math.max(segments.length - 1, 0)));

  const hint = await askClosest(ctx, segments);
  if (hint !== undefined) {
    followHint(address, hint);
    return;
  }

  const depth = await deepestParent(segments);
  if (depth !== null) {
    show(address, depth);
  }
}

/** "Closest folder" goes to href */
function pointUpLink({ upLink }: Address, href: string) {
  if (upLink) {
    upLink.href = href;
  }
}

/** the folder URL depth segments deep ("/" at 0) */
function folderUrl(segments: string[], depth: number) {
  const path = segments.slice(0, depth).map(encodeURIComponent).join("/");
  return `/${path}${depth > 0 ? "/" : ""}`;
}

/** the first hook provider's answer that is a folder path */
async function askClosest(ctx: Ctx, segments: string[]) {
  const answers = await ctx.hooks.ask(NOT_FOUND_CLOSEST_HOOK, segments);
  const [hint] = answers.filter(
    (answer): answer is string => typeof answer === "string" && answer.startsWith("/"),
  );
  return hint;
}

/** one of the address's own parents: mark the rest as missing; elsewhere: only the link moves */
function followHint(address: Address, hint: string) {
  const hintSegments = hint.split("/").filter(Boolean);
  const matched = sharedDepth(address.segments, hintSegments);
  if (matched === hintSegments.length) {
    show(address, matched);
    return;
  }
  pointUpLink(address, hint);
}

/** how many leading segments the hint shares with the address */
function sharedDepth(segments: string[], hintSegments: string[]) {
  const limit = Math.min(hintSegments.length, segments.length);
  let matched = 0;
  while (
    matched < limit &&
    folderUrl(segments, matched + 1).endsWith(`/${hintSegments[matched]}/`)
  ) {
    matched += 1;
  }
  return matched;
}

/** the deepest parent that answers, probed deepest first, at most MAX_PROBES of them; 0 when
 *  none does, null when offline (the parent folder stays) */
async function deepestParent(segments: string[]) {
  const lowestProbed = Math.max(1, segments.length - MAX_PROBES);
  for (let depth = segments.length - 1; depth >= lowestProbed; depth -= 1) {
    try {
      const response = await fetch(folderUrl(segments, depth), { method: "HEAD" });
      if (response.ok) {
        return depth;
      }
    } catch {
      return null;
    }
  }
  return 0;
}

/** "Closest folder" at the parent depth segments deep, and the address with the rest marked as
 *  missing */
function show(address: Address, depth: number) {
  const { segments, endsWithSlash, addressBox } = address;
  pointUpLink(address, folderUrl(segments, depth));
  if (!addressBox) {
    return;
  }

  const foundPart = document.createElement("span");
  foundPart.className = "ok";
  const missingPart = document.createElement("mark");
  const found = `/${segments.slice(0, depth).join("/")}${depth > 0 ? "/" : ""}`;
  const keepsSlash = endsWithSlash && segments.length > 0;
  const missing = segments.slice(depth).join("/") + (keepsSlash ? "/" : "");
  addressBox.replaceChildren(fold(foundPart, found), fold(missingPart, missing));
}

/** a break chance after each "/", as boot draws it: a narrow box folds the address between
 *  folders */
function fold(box: HTMLElement, address: string) {
  const parts = address.split("/");
  for (const [index, part] of parts.entries()) {
    const isLast = index === parts.length - 1;
    box.append(isLast ? part : `${part}/`, document.createElement("wbr"));
  }
  return box;
}

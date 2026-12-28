// Not found page (404.html, nginx's error_page for every missing URL). Shows the requested address
// with the missing part marked, and points "Closest folder" at the deepest parent that exists.
//
// Service: before probing, it uses `notFound:closest` (NOT_FOUND_CLOSEST), a function from the
// decoded path segments to an answer. A provider that knows better answers with a folder path
// ("/a/b/"); the first answer is used as it is.
//
// The setup does, in order:
// 1. the parent folder as "Closest folder" (boot already shows it);
// 2. a provider's answer, if any;
// 3. else a probe of the address's parents, deepest first, marking what is missing.

import { defineExtension, NOT_FOUND_CLOSEST, type PageExt } from "../../api";
import { pageUrl } from "../../lib/page-url";
import type manifest from "./manifest";

/** the most parents probed: a typo is usually in the last segment */
const MAX_PROBES = 8;

/** the requested address and the page parts that show it */
interface Address {
  /** the address's decoded path segments */
  segments: string[];
  /** whether the address ends with "/" */
  endsWithSlash: boolean;
  /** the address as shown, missing part marked (the nf.path place, #nfPath) */
  addressBox: HTMLElement;
  /** "Closest folder" (#nfUp) */
  upLink: HTMLAnchorElement | null;
}

/** points "Closest folder" at the deepest parent that exists */
export default defineExtension<typeof manifest>(async (ext) => {
  const segments = ext.CD.segments;
  const address: Address = {
    segments,
    endsWithSlash: ext.CD.pathname.endsWith("/"),
    addressBox: ext.page.claim("nf.path"),
    upLink: document.getElementById("nfUp") as HTMLAnchorElement | null,
  };
  // turned off: the link goes back to where boot pointed it
  const bootHref = address.upLink?.getAttribute("href");
  ext.signal.addEventListener(
    "abort",
    () => {
      if (bootHref === null || bootHref === undefined) {
        address.upLink?.removeAttribute("href");
      } else {
        address.upLink?.setAttribute("href", bootHref);
      }
    },
    { once: true },
  );
  // boot (CD.fillHero) already shows the parent folder and labels the search button, so the first
  // paint is final; only a probe answer that differs from the parent folder changes the address.
  pointUpLink(address, folderUrl(segments, Math.max(segments.length - 1, 0)));

  const hint = await askClosest(ext, segments);
  if (ext.signal.aborted) {
    return;
  }
  if (hint !== undefined) {
    followHint(address, hint);
    return;
  }

  const depth = await deepestParent(segments, ext.signal);
  if (depth !== null && !ext.signal.aborted) {
    show(address, depth);
  }
});

/** "Closest folder" goes to href */
function pointUpLink({ upLink }: Address, href: string) {
  if (upLink) {
    upLink.href = pageUrl(href);
  }
}

/** the folder URL depth segments deep ("/" at 0) */
function folderUrl(segments: string[], depth: number) {
  const path = segments.slice(0, depth).map(encodeURIComponent).join("/");
  return `/${path}${depth > 0 ? "/" : ""}`;
}

/** the first hook provider's answer that is a folder path */
async function askClosest(ext: Pick<PageExt, "use">, segments: string[]) {
  const finders = await ext.use(NOT_FOUND_CLOSEST);
  // a provider that throws or rejects is dropped
  const settled = await Promise.allSettled(finders.map(async (find) => find(segments)));
  const answers = settled.flatMap((result) =>
    result.status === "fulfilled" ? [result.value] : [],
  );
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
async function deepestParent(segments: string[], signal: AbortSignal) {
  const lowestProbed = Math.max(1, segments.length - MAX_PROBES);
  for (let depth = segments.length - 1; depth >= lowestProbed; depth -= 1) {
    try {
      const response = await fetch(folderUrl(segments, depth), { method: "HEAD", signal });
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

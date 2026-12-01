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

/** points "Closest folder" at the deepest parent that exists */
export default async function mount(ctx: Ctx) {
  const { CD } = ctx;
  const doc = document;
  const segments = CD.segments;
  const endsWithSlash = location.pathname.endsWith("/");
  const folderUrl = (depth: number) =>
    `/${segments.slice(0, depth).map(encodeURIComponent).join("/")}${depth ? "/" : ""}`;
  const addressBox = doc.getElementById("nfPath");
  const upLink = doc.getElementById("nfUp") as HTMLAnchorElement | null;
  // a break chance after each "/", as boot draws it: a narrow box folds the address between folders
  const fold = (box: HTMLElement, address: string) => {
    address.split("/").forEach((part, i, parts) => {
      box.append(i < parts.length - 1 ? `${part}/` : part, doc.createElement("wbr"));
    });
    return box;
  };
  const show = (depth: number) => {
    if (upLink) upLink.href = folderUrl(depth);
    if (!addressBox) return;
    const foundPart = doc.createElement("span");
    foundPart.className = "ok";
    const missingPart = doc.createElement("mark");
    addressBox.replaceChildren(
      fold(foundPart, `/${segments.slice(0, depth).join("/")}${depth ? "/" : ""}`),
      fold(
        missingPart,
        segments.slice(depth).join("/") + (endsWithSlash && segments.length ? "/" : ""),
      ),
    );
  };
  // boot (CD.fillHero) already shows the parent folder and labels the search button, so the first
  // paint is final; only a probe answer that differs from the parent folder changes the address.
  if (upLink) upLink.href = folderUrl(Math.max(segments.length - 1, 0));
  const [hint] = (await ctx.hooks.ask(NOT_FOUND_CLOSEST_HOOK, segments)).filter(
    (answer): answer is string => typeof answer === "string" && answer.startsWith("/"),
  );
  if (hint) {
    const hintSegments = hint.split("/").filter(Boolean);
    let matched = 0;
    while (
      matched < hintSegments.length &&
      matched < segments.length &&
      folderUrl(matched + 1).endsWith(`/${hintSegments[matched]}/`)
    )
      matched++;
    // one of the address's own parents: mark the rest as missing; elsewhere: only the link moves
    if (matched === hintSegments.length) return show(matched);
    if (upLink) upLink.href = hint;
    return;
  }
  // deepest first, a few requests at most; a typo is usually in the last segment
  for (let depth = segments.length - 1, tries = 0; depth > 0; depth--, tries++) {
    if (tries === 8) return show(0);
    try {
      if ((await fetch(folderUrl(depth), { method: "HEAD" })).ok) return show(depth);
    } catch {
      return; // offline: keep the parent folder
    }
  }
  show(0);
}

// The status pages' card (pages/_404.html, pages/_500.html). nginx sends them at the URL that was
// asked for, so the page reads what went wrong from there: the path that is missing, its folder,
// and the code it came with (500.html also answers 502, 503 and 504).
import { $ } from "../../shared/dom.ts";
import { base } from "../../shared/edition.ts";
import { pagePath, pathSegments } from "../../shared/page.ts";
import { safeDecode } from "../../shared/text.ts";

/** Fills in the status card: the code, the missing path and the "Up one folder" link. */
export function initStatus() {
  // 0 where the browser doesn't tell (and 200 on the dev server's /404.html): keep the page's own.
  const navigation = performance.getEntriesByType?.("navigation")[0] as
    | PerformanceNavigationTiming
    | undefined;
  const status = navigation?.responseStatus ?? 0;
  if (status >= 400) {
    $(".status-card__code").textContent = String(status);
  }

  const path = document.querySelector<HTMLElement>(".status-card__path");
  if (path) {
    path.querySelector("code")!.textContent = safeDecode(pagePath);
    path.hidden = false;
  }

  // The folder the missing path was in. At the top level that is the root, which "RAW home"
  // already links to.
  const upLink = document.querySelector<HTMLAnchorElement>("#status-up");
  if (upLink && pathSegments.length > 1) {
    upLink.href = `${base}/${pathSegments.slice(0, -1).join("/")}/`;
    upLink.hidden = false;
  }
}

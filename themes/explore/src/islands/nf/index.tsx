// Not found page (404.html, nginx's error_page for every missing URL). Shows the requested address
// with the missing part marked, and points "Closest folder" at the deepest parent that exists.
import type { IslandCtx } from "../../core/islands";

export default async function mount({ CD }: IslandCtx) {
  const d = document;
  const seg = CD.seg;
  const slash = location.pathname.endsWith("/");
  const dir = (n: number) =>
    `/${seg.slice(0, n).map(encodeURIComponent).join("/")}${n ? "/" : ""}`;
  const path = d.getElementById("nfPath");
  const up = d.getElementById("nfUp") as HTMLAnchorElement | null;
  // a break chance after each "/", as boot draws it: a narrow box folds the address between folders
  const fold = (e: HTMLElement, s: string) => {
    s.split("/").forEach((p, i, a) => {
      e.append(i < a.length - 1 ? `${p}/` : p, d.createElement("wbr"));
    });
    return e;
  };
  const show = (n: number) => {
    if (up) up.href = dir(n);
    if (!path) return;
    const ok = d.createElement("span");
    ok.className = "ok";
    const miss = d.createElement("mark");
    path.replaceChildren(
      fold(ok, `/${seg.slice(0, n).join("/")}${n ? "/" : ""}`),
      fold(miss, seg.slice(n).join("/") + (slash && seg.length ? "/" : "")),
    );
  };
  // boot (CD.h) already shows the parent folder and labels the search button, so the first paint is
  // final; only a probe answer that differs from the parent folder changes the address.
  if (up) up.href = dir(Math.max(seg.length - 1, 0));
  // deepest first, a few requests at most; a typo is usually in the last segment
  for (let n = seg.length - 1, tries = 0; n > 0; n--, tries++) {
    if (tries === 8) return show(0);
    try {
      if ((await fetch(dir(n), { method: "HEAD" })).ok) return show(n);
    } catch {
      return; // offline: keep the parent folder
    }
  }
  show(0);
}

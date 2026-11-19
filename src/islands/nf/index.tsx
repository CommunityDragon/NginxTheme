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
  const q = d.getElementById("nfQ");
  const show = (n: number) => {
    if (up) up.href = dir(n);
    if (!path) return;
    const ok = d.createElement("span");
    ok.className = "ok";
    ok.textContent = `/${seg.slice(0, n).join("/")}${n ? "/" : ""}`;
    const miss = d.createElement("mark");
    miss.textContent =
      seg.slice(n).join("/") + (slash && seg.length ? "/" : "");
    path.replaceChildren(ok, miss);
  };
  if (q && seg.length)
    q.textContent = CD.f(CD.t("nf.search", "Search for {name}"), {
      name: seg[seg.length - 1],
    });
  // until the probe answers: the parent folder
  show(Math.max(seg.length - 1, 0));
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

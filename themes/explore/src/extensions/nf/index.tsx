// Not found page (404.html, nginx's error_page for every missing URL). Shows the requested address
// with the missing part marked, and points "Closest folder" at the deepest parent that exists.
//
// Hook: before probing, it asks `notFound:closest` (detail: the decoded path segments). A provider
// that knows better answers with a folder path ("/a/b/"); the first answer is used as it is.
import type { Ctx } from "../../core/ext/api";

export default async function mount(ctx: Ctx) {
  const { CD } = ctx;
  const d = document;
  const seg = CD.segments;
  const slash = location.pathname.endsWith("/");
  const dir = (n: number) => `/${seg.slice(0, n).map(encodeURIComponent).join("/")}${n ? "/" : ""}`;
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
  // boot (CD.fillHero) already shows the parent folder and labels the search button, so the first paint is
  // final; only a probe answer that differs from the parent folder changes the address.
  if (up) up.href = dir(Math.max(seg.length - 1, 0));
  const [hint] = (await ctx.hooks.ask("notFound:closest", seg)).filter(
    (x): x is string => typeof x === "string" && x.startsWith("/"),
  );
  if (hint) {
    const hs = hint.split("/").filter(Boolean);
    let n = 0;
    while (n < hs.length && n < seg.length && dir(n + 1).endsWith(`/${hs[n]}/`)) n++;
    // one of the address's own parents: mark the rest as missing; elsewhere: only the link moves
    if (n === hs.length) return show(n);
    if (up) up.href = hint;
    return;
  }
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

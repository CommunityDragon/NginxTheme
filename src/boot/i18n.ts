// Body of /.theme/v5/i18n/<lang>.<hash>.js. The build wraps it as (function(L){ ...this... })(dict).
// boot.ts document.write()s it as a blocking <script> from <head> for non-English visitors, so it
// runs before a single byte of <body> is parsed.
//
// No-flash guarantee: the observer below sees every element the parser inserts. Mutation observer
// callbacks are microtasks, and a microtask checkpoint always runs before the browser's next
// rendering opportunity, so English text in [data-i] nodes is swapped before it can be painted.
// It stops at <h1 id=path> (the start of nginx's listing, which can be huge), CD.e() turns it back
// on for nginx-after.html, and DOMContentLoaded does a final sweep and disconnects.
export {};

declare const L: Record<string, string>;

const d = document;
const h = d.documentElement;
const CD = window.CD;
CD.L = L;

// labels nginx renders itself (parent row, column heads) are replaced through CSS content: var(--t-*)
const vars: Record<string, string> = {
  up: "list.parent",
  name: "fileExplorer.name",
  size: "fileExplorer.size",
  date: "fileExplorer.modified",
};
for (const k in vars)
  if (L[vars[k]]) h.style.setProperty(`--t-${k}`, JSON.stringify(L[vars[k]]));

const fix = (el: Element) => {
  const k = el.getAttribute("data-i");
  if (k && L[k] && el.textContent !== L[k]) el.textContent = L[k];
  const a = el.getAttribute("data-ia");
  if (a)
    for (const p of a.split(";")) {
      const [at, key] = p.split(":");
      if (L[key] && el.getAttribute(at) !== L[key]) el.setAttribute(at, L[key]);
    }
};
const sweep = (r: ParentNode) =>
  r.querySelectorAll("[data-i],[data-ia]").forEach(fix);
const walk = (n: Node) => {
  if (n.nodeType === 3) {
    const p = n.parentElement;
    if (p?.hasAttribute("data-i")) fix(p);
    return;
  }
  if (n.nodeType !== 1) return;
  const e = n as Element;
  if (e.id === "path") mo.disconnect();
  if (e.hasAttribute("data-i") || e.hasAttribute("data-ia")) fix(e);
  if (e.firstElementChild) sweep(e);
};
const mo = new MutationObserver((rs) => {
  for (const r of rs) {
    if (r.type === "characterData") walk(r.target);
    else r.addedNodes.forEach(walk);
  }
});
const on = () =>
  mo.observe(d, { childList: true, subtree: true, characterData: true });
on();
CD.T = on;
CD.tr = sweep;
d.addEventListener("DOMContentLoaded", () => {
  mo.disconnect();
  sweep(d);
});

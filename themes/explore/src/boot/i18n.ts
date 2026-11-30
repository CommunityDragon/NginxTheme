// Body of /.theme/v5/i18n/<lang>.<hash>.js. The build wraps it as
// (function(L){ ...this... })(dict), so L is the language's dictionary. boot.ts document.write()s
// it as a blocking <script> from <head> for non-English visitors, so it runs before a single byte
// of <body> is parsed.
//
// It sets up, in order: 1. CD.dictionary and the .xl class; 2. the language's CSS; 3. the --t-*
// labels for what nginx renders itself; 4. the observer that translates [data-i] / [data-ia]
// elements as the parser inserts them; 5. the final sweep on DOMContentLoaded.
//
// No-flash guarantee: the observer below sees every element the parser inserts. Mutation observer
// callbacks are microtasks, and a microtask checkpoint always runs before the browser's next
// rendering opportunity, so English text in [data-i] nodes is swapped before it can be painted.
// It stops at <h1 id=path> (the start of nginx's listing, which can be huge), CD.enhanceListing()
// turns it back on for nginx-after.html, and DOMContentLoaded does a final sweep and disconnects.
export {};

declare const L: Record<string, string>;

const d = document;
const h = d.documentElement;
const CD = window.CD;
CD.dictionary = L;
// the menus' descriptions are in the lazy dictionary (CD.lazyDictionaryUrl): hidden until core
// merges it (core/ext/host.ts)
h.classList.add("xl");
// this language's rules from src/i18n/lang.css (fonts, tracking, the .xl rule), the build puts them
// under "~css"; added before <body> is parsed, so the first paint already has them
if (L["~css"]) d.head.append(Object.assign(d.createElement("style"), { textContent: L["~css"] }));

// labels nginx renders itself (parent row, column heads) are replaced through CSS
// content: var(--t-*)
const vars: Record<string, string> = {
  up: "list.parent",
  name: "fileExplorer.name",
  size: "fileExplorer.size",
  date: "fileExplorer.modified",
};
for (const k in vars) if (L[vars[k]]) h.style.setProperty(`--t-${k}`, JSON.stringify(L[vars[k]]));

// A string may hold {name} for a child element marked data-p=name (a link inside a sentence), so
// the sentence is translated whole and the element moves to wherever the language puts it. A
// missing child (the parser hasn't reached it yet) is left out until walk() sees it arrive.
const fix = (el: Element) => {
  const s = L[el.getAttribute("data-i") as string];
  if (s) {
    const w = s
      .split(/\{(\w+)\}/)
      .map((x, i) => (i % 2 ? el.querySelector(`:scope>[data-p=${x}]`) : x))
      .filter(Boolean) as (string | Element)[];
    const c = el.childNodes;
    if (
      w.length !== c.length ||
      w.some((x, i) => (typeof x === "string" ? c[i].nodeValue !== x : c[i] !== x))
    )
      el.replaceChildren(...w);
  }
  const a = el.getAttribute("data-ia");
  if (a)
    for (const p of a.split(";")) {
      const [at, key] = p.split(":");
      if (L[key] && el.getAttribute(at) !== L[key]) el.setAttribute(at, L[key]);
    }
};
const sweep = (r: ParentNode) => r.querySelectorAll("[data-i],[data-ia]").forEach(fix);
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
  if (e.hasAttribute("data-p") && e.parentElement) fix(e.parentElement);
  if (e.firstElementChild) sweep(e);
};
const mo = new MutationObserver((rs) => {
  for (const r of rs) {
    if (r.type === "characterData") walk(r.target);
    else r.addedNodes.forEach(walk);
  }
});
const on = () => mo.observe(d, { childList: true, subtree: true, characterData: true });
on();
CD.observeTranslations = on;
CD.translateTree = sweep;
d.addEventListener("DOMContentLoaded", () => {
  mo.disconnect();
  sweep(d);
});

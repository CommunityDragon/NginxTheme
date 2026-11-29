// Long file names in the listing. Boot cuts them in the middle (CD.nm: the head .b with a CSS
// ellipsis, the stem's end .t and the extension .x), but CSS cuts the head at a letter and leaves up
// to a letter's width blank before the end. Here the head's box is narrowed to the letters that fit
// plus the ellipsis, so the end follows it with no gap. The text itself stays whole (find in page,
// copy, screen readers). Each letter's advance is read once from hidden boxes in the name's fonts
// (head and end, extension, size); a new list width re-cuts every name. Unmeasured, CSS does the cut.
// The size column fits each row's size (main.css), so a row's room is the name and size columns'
// together less its own size text; while the size is hidden (dates on a phone) it is the name's.
const d = document;
const FONT = [
  "fontFamily",
  "fontSize",
  "fontWeight",
  "fontStyle",
  "letterSpacing",
  "fontFeatureSettings",
  "fontVariationSettings",
] as const;
type Box = { e: HTMLElement; w: Map<string, number> };
let W = 0;
let bx: Box[] = [];

const box = (s: CSSStyleDeclaration): Box => {
  const e = d.createElement("span");
  e.ariaHidden = "true";
  e.style.cssText =
    "position:fixed;top:0;left:0;width:0;height:0;overflow:hidden;visibility:hidden;white-space:pre";
  for (const p of FONT) e.style[p] = s[p];
  d.body.append(e);
  return { e, w: new Map() };
};
const tw = (s: string, m: Box) => {
  const add = [...new Set(s)].filter((c) => !m.w.has(c));
  if (add.length) {
    m.e.replaceChildren(
      ...add.map((c) => {
        const e = d.createElement("span");
        e.textContent = c;
        return e;
      }),
    );
    add.forEach((c, i) => {
      m.w.set(c, m.e.children[i].getBoundingClientRect().width);
    });
  }
  let w = 0;
  for (const c of s) w += m.w.get(c) || 0;
  return w;
};

/** fit one name link (a row CD.nm named); a no-op until names() measured the list */
export function cut(a: HTMLElement) {
  const [b, t, x] = a.children as unknown as HTMLElement[];
  if (!W || !x || b.className !== "b") return;
  const [m, mx, ms] = bx;
  const h = b.textContent || "";
  const s = ms && a.parentElement?.nextElementSibling?.textContent;
  const r =
    W -
    tw(t.textContent || "", m) -
    tw(x.textContent || "", mx) -
    (s ? tw(s, ms) : 0);
  let v = "";
  if (h && tw(h, m) > r) {
    const e = r - tw("…", m);
    let lo = 0;
    let hi = h.length;
    while (lo < hi) {
      const k = (lo + hi + 1) >> 1;
      if (tw(h.slice(0, k), m) <= e) lo = k;
      else hi = k - 1;
    }
    v = `${(tw(h.slice(0, lo), m) + tw("…", m) + 0.5).toFixed(2)}px`;
  }
  if (b.style.maxWidth !== v) b.style.maxWidth = v;
}

/** measure the listing's name column (once the fonts are in) and keep every name fitted to it */
export function names() {
  const list = d.getElementById("list");
  if (!list) return;
  const links = () => list.querySelectorAll<HTMLElement>("td.link a");
  const fit = () => {
    let a: HTMLElement | undefined;
    for (const e of links())
      if (e.firstElementChild?.className === "b" && e.offsetWidth) {
        a = e;
        break;
      }
    if (!a) return;
    const sc = a.parentElement?.nextElementSibling as HTMLElement | null;
    const on = !!sc?.offsetWidth;
    const w =
      Math.floor(
        a.getBoundingClientRect().width +
          (on && sc ? sc.getBoundingClientRect().width : 0),
      ) - (on ? 2 : 1);
    if (w === W && on === bx.length > 2) return;
    W = w;
    for (const o of bx) o.e.remove();
    bx = [box(getComputedStyle(a)), box(getComputedStyle(a.children[2]))];
    if (on && sc) bx.push(box(getComputedStyle(sc)));
    for (const e of links()) cut(e);
  };
  d.fonts.ready.then(() => new ResizeObserver(fit).observe(list));
}

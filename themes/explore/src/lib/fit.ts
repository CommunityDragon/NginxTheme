// Desktop: the sticky cards (aside#side, aside#details; main.css, top 76px) stay below the nav at
// the foot of the page. A sticky box cannot leave its grid row, so once the footer comes up a card
// taller than the room left above the row's end is pushed up under the nav; this shortens it to
// that room instead (it scrolls inside, as it does when taller than the screen). Only while the
// listing is the row's tallest item: a card that is itself the tallest sets the row, and shortening
// it would shorten the page under the reader, so that one just scrolls with the page as before.
// Started by the details extension (folder pages) and the side extension (every folder page and
// view on a wide screen), whichever comes first.

const d = document;
let armed = false;

export function fit() {
  const lay = d.getElementById("layout");
  const mid = d.getElementById("center");
  if (armed || !lay || !mid) return;
  armed = true;
  const wide = matchMedia("(min-width:861px)");
  const els = [d.getElementById("side"), d.getElementById("details")].filter(
    (e): e is HTMLElement => !!e,
  );
  const last = new Map<HTMLElement, string>();
  const run = () => {
    const pad = parseFloat(getComputedStyle(lay).paddingBottom);
    const end = lay.getBoundingClientRect().bottom - pad;
    // main.css caps both at 100vh - 92px
    const cap = innerHeight - 92;
    const nat = (e: HTMLElement) => Math.min(e.scrollHeight, cap);
    const on = wide.matches && els.every((e) => nat(e) <= mid.offsetHeight + 1);
    for (const e of els) {
      const room = Math.floor(end - parseFloat(getComputedStyle(e).top));
      // below 160px it gives up and lets the page take it away
      const v = on && room < nat(e) ? `${Math.max(room, 160)}px` : "";
      if (last.get(e) !== v) {
        last.set(e, v);
        e.style.maxHeight = v;
      }
    }
  };
  // core/scroll onScroll(), inlined: lib never imports core
  addEventListener("scroll", run, { passive: true });
  addEventListener("resize", run);
  d.addEventListener("cd:sel", run);
  const ro = new ResizeObserver(run);
  for (const e of [lay, mid, ...els]) ro.observe(e);
  run();
}

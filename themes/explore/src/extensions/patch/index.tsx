// The patch crumb's popover: the same folder in the other channel, recent patches (from the feed
// extension's cache, cd.feed) and All patches. Filled on every open; if the first press already
// opened it before this chunk arrived, it is filled at mount.
import type { Ctx } from "../../core/ext/api";

export default function mount({ CD }: Ctx) {
  const d = document;
  const $ = (id: string) => d.getElementById(id);
  const pp = $("patchpop");
  if (!pp || pp.dataset.m) return;
  pp.dataset.m = "1";
  const fill = () => {
    // under a game root (/lol/latest/…) the channel is the second segment
    const at = CD.gameRoot ? 1 : 0;
    const root = `/${CD.gameRoot || "lol"}`;
    const rest = CD.segments
      .slice(at + 1)
      .map(encodeURIComponent)
      .join("/");
    const sub = rest ? `${rest}/` : "";
    const link = (a: HTMLAnchorElement, p: string) => {
      a.href = `${root}/${p}/${sub}`;
      a.classList.toggle("on", p === CD.segments[at]);
    };
    for (const a of pp.querySelectorAll<HTMLAnchorElement>("[data-pc]"))
      link(a, a.dataset.pc as string);
    const all = pp.querySelector<HTMLAnchorElement>("[data-all]");
    if (all) all.href = `${root}/`;
    // recent patch folders and their release dates, cached by the feed extension on the home page
    let rec: [string, number][] = [];
    try {
      rec = (JSON.parse(CD.getStored("cd.feed") || "{}").p || []).filter((x: [string, number]) =>
        /^\d+\.\d+$/.test(x[0]),
      );
    } catch {}
    const box = $("ppRecent");
    // the feed's patches are League's
    if (!box || !rec.length || CD.game !== "lol") return;
    const el = (tag: string, cls: string, txt = "") => {
      const n = d.createElement(tag);
      n.className = cls;
      n.textContent = txt;
      return n;
    };
    box.replaceChildren(
      el("div", "gap"),
      el("div", "lbl", CD.t("land.recent", "Recent updates")),
      ...rec.slice(0, 4).map(([p, t]) => {
        const a = el("a", "") as HTMLAnchorElement;
        link(a, p);
        a.append(
          el("span", "tx", p),
          el(
            "span",
            "v",
            new Date(t)
              .toLocaleDateString(CD.lang === "en" ? "en-GB" : CD.lang, {
                day: "numeric",
                month: "short",
              })
              .replace(/\bSept\b(?!\.)/, "Sep"),
          ),
        );
        return a;
      }),
      el("div", "gap"),
    );
  };
  pp.addEventListener("beforetoggle", (e) => {
    if ((e as ToggleEvent).newState === "open") fill();
  });
  if (pp.matches(":popover-open")) fill();
}

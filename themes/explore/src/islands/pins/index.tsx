// Sidebar "Pinned" section. Pins are pathnames in localStorage cd.pins (folders end in "/"),
// toggled by the star in the details panel. Hook with the side island: this island owns its own
// <div id=pins>, appended to aside#side after #sidex (which the side island renders into with
// Preact), so neither re-render touches the other. Re-renders on `cd:pins` and when another tab
// changes the list. A file pin opens its folder with the file selected (#f=<name>).
import { t } from "../../core/i18n";
import type { IslandCtx } from "../../core/islands";
import { kind } from "../details/rows";

const IC: Record<string, string> = {
  image: "image",
  audio: "audio",
  video: "video",
  font: "font",
  bin: "bin",
  text: "json",
};
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const dec = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

// the listing's mask icons (main.css --i-*), inline: not worth a stylesheet for one rule
const mask = (k: string) => {
  const m = `var(--i-${k}) center/contain no-repeat`;
  return `background:currentColor;-webkit-mask:${m};mask:${m}`;
};

export default function mount({ CD }: IslandCtx) {
  const side = document.getElementById("side");
  if (!side) return;
  const box = document.createElement("div");
  box.id = "pins";
  side.append(box);
  const draw = () => {
    let l: string[] = [];
    try {
      l = JSON.parse(CD.get("cd.pins") || "[]");
    } catch {}
    box.hidden = !l.length;
    // the last segment, or with i=2 the one above it
    const seg = (p: string, i = 1) => {
      const a = p.replace(/\/$/, "").split("/");
      return dec(a[a.length - i] || "");
    };
    // two pins of one name are told apart by the nearest folder above that differs, dimmed:
    // /val/latest/ and /lor/latest/ read "val/latest" and "lor/latest"; el_gr.json under
    // /tft/latest/cdragon/tft/ and /lol/pbe/cdragon/tft/ read "latest/…/" and "pbe/…/"
    const twin = (p: string) => {
      const o = l.filter((q) => q !== p && seg(q) === seg(p));
      if (!o.length) return "";
      const n = p.replace(/\/$/, "").split("/").length;
      for (let k = 2; k < n; k++)
        if (o.every((q) => seg(q, k) !== seg(p, k)))
          return `${seg(p, k)}/${k > 2 ? "…/" : ""}`;
      return `${seg(p, 2)}/`;
    };
    box.innerHTML = l.length
      ? `<div class=sh>${esc(t("pins.title"))}</div>${l
          .map((p) => {
            const dir = p.endsWith("/");
            const n = seg(p) || "/";
            const up = twin(p);
            const i = p.lastIndexOf("/") + 1;
            const href = dir ? p : `${p.slice(0, i)}#f=${p.slice(i)}`;
            const icon = dir
              ? '<svg class="i fo" aria-hidden=true><use href="#i-folder"/></svg>'
              : `<span class=i style="${mask(IC[kind(n)] || "file")}" aria-hidden=true></span>`;
            return `<a class="si${p === location.pathname ? " on" : ""}" href="${esc(href)}" title="${esc(dec(p))}">${icon}<span class=t>${up ? `<span class=fa>${esc(up)}</span>` : ""}${esc(n)}</span></a>`;
          })
          .join("")}`
      : "";
  };
  draw();
  document.addEventListener("cd:pins", draw);
  addEventListener("storage", (e) => {
    if (e.key === "cd.pins") draw();
  });
  // a file pin to this same folder: the hash changes but the page does not reload
  box.addEventListener("click", (e) => {
    const a = (e.target as Element).closest("a");
    const u = a && new URL(a.href);
    if (
      u &&
      u.pathname === location.pathname &&
      u.hash &&
      u.hash !== location.hash
    ) {
      e.preventDefault();
      location.hash = u.hash;
    }
  });
}

// Sidebar "Pinned" section. Pins are pathnames in localStorage cd.pins (folders end in "/"),
// toggled by the star in the details panel. Hook with the side extension: this extension owns its own
// <div id=pins>, appended to aside#side after #sidex (which the side extension renders into with
// Preact), so neither re-render touches the other. Re-renders on `cd:pins` and when another tab
// changes the list. A file pin opens its folder with the file selected (#f=<name>).

import { render } from "preact";
import type { Ctx } from "../../core/ext/api";
import { t } from "../../core/i18n";
import { dec, icon } from "../../lib/rows";

// the listing's mask icons (main.css --i-*), inline: not worth a stylesheet for one rule
const mask = (k: string) => {
  const m = `var(--i-${k}) center/contain no-repeat`;
  return `background:currentColor;-webkit-mask:${m};mask:${m}`;
};

// the last segment, or with i=2 the one above it
const seg = (p: string, i = 1) => {
  const a = p.replace(/\/$/, "").split("/");
  return dec(a[a.length - i] || "");
};

function Pins({ l }: { l: string[] }) {
  if (!l.length) return null;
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
  return (
    <>
      <div class="sh">{t("pins.title")}</div>
      {l.map((p) => {
        const dir = p.endsWith("/");
        const n = seg(p) || "/";
        const up = twin(p);
        const i = p.lastIndexOf("/") + 1;
        const href = dir ? p : `${p.slice(0, i)}#f=${p.slice(i)}`;
        return (
          <a
            class={p === location.pathname ? "si on" : "si"}
            href={href}
            title={dec(p)}
          >
            {dir ? (
              <svg class="i fo" aria-hidden="true">
                <use href="#i-folder" />
              </svg>
            ) : (
              <span class="i" style={mask(icon(n))} aria-hidden="true" />
            )}
            <span class="t">
              {up ? <span class="fa">{up}</span> : null}
              {n}
            </span>
          </a>
        );
      })}
    </>
  );
}

export default function mount({ CD }: Ctx) {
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
    render(<Pins l={l} />, box);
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

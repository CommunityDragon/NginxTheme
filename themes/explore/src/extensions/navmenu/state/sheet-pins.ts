// Pins in the phone sheet (the details panel's Pin): the sidebar that lists them is for wide
// screens only.
import { escapeHtml } from "../../../lib/html";
import { readList } from "../../../lib/lists";
import { icon, word } from "./words";

// own copy: a lazy chunk shared by navmenu alone would be a new request (lib/rows
// decodeSafely is canonical)
const dec = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/** the first eight pins, as links; the section hides with none */
export function drawPins(section: HTMLElement) {
  const l = readList("cd.pins");
  section.hidden = !l.length;
  section.innerHTML = l.length
    ? `<h3>${escapeHtml(word("pins.title", "Pinned"))}</h3><div class=phone-menu__pins>${l
        .slice(0, 8)
        .map((p) => {
          const dir = p.endsWith("/");
          const n = dec(p.replace(/\/$/, "").split("/").pop() || "/");
          const i = p.lastIndexOf("/") + 1;
          const href = dir ? p : `${p.slice(0, i)}#f=${p.slice(i)}`;
          const ic = dir
            ? icon("folder")
            : '<span class=i style="background:currentColor;-webkit-mask:var(--i-file) center/contain no-repeat;mask:var(--i-file) center/contain no-repeat"></span>';
          return `<a href="${escapeHtml(href)}" title="${escapeHtml(dec(p))}">${ic}<span>${escapeHtml(n)}</span></a>`;
        })
        .join("")}</div>`
    : "";
}

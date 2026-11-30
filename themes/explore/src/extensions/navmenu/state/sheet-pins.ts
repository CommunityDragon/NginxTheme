// Pins in the phone sheet (the details panel's Pin): the sidebar that lists them is for wide
// screens only.
import { escapeHtml } from "../../../lib/html";
import { readList } from "../../../lib/lists";
import { icon, word } from "./words";

// own copy: a lazy chunk shared by navmenu alone would be a new request (lib/rows
// decodeSafely is canonical)
const decodeSafely = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};

/** the first eight pins, as links; the section hides with none */
export function drawPins(section: HTMLElement) {
  const pins = readList("cd.pins");
  section.hidden = !pins.length;
  section.innerHTML = pins.length
    ? `<h3>${escapeHtml(word("pins.title", "Pinned"))}</h3><div class=phone-menu__pins>${pins
        .slice(0, 8)
        .map((path) => {
          const isFolder = path.endsWith("/");
          const name = decodeSafely(path.replace(/\/$/, "").split("/").pop() || "/");
          const cut = path.lastIndexOf("/") + 1;
          const href = isFolder ? path : `${path.slice(0, cut)}#f=${path.slice(cut)}`;
          const iconMarkup = isFolder
            ? icon("folder")
            : '<span class=i style="background:currentColor;-webkit-mask:var(--i-file) center/contain no-repeat;mask:var(--i-file) center/contain no-repeat"></span>';
          return `<a href="${escapeHtml(href)}" title="${escapeHtml(decodeSafely(path))}">${iconMarkup}<span>${escapeHtml(name)}</span></a>`;
        })
        .join("")}</div>`
    : "";
}

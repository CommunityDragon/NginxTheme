// Sidebar "Pinned" section. Pins are pathnames in localStorage cd.pins (folders end in "/"),
// toggled by the star in the details panel. Its own <div id=pins> box in the side place (aside#side,
// after the side extension's #sidex). Re-renders on `cd:pins` and when another tab changes the
// list. A file pin opens its folder with the file selected (#f=<name>).
//
// The setup, in order:
// 1. the #pins box in the side place;
// 2. draws it now, on cd:pins and when another tab changes cd.pins;
// 3. a click on a pin to this same folder only changes the hash.
import { defineExtension, t } from "../../api";
import { onEvent, PINS_EVENT } from "../../lib/events";
import { listingUrl, splitPath } from "../../lib/file-url";
import { readList } from "../../lib/lists";
import { decodeSafely, iconOf } from "../../lib/rows";
import type manifest from "./manifest";

/** the sidebar's Pinned section, kept in step with cd.pins */
export default defineExtension<typeof manifest>(({ page, signal }) => {
  const box = page.mount("side", { id: "pins" });
  const draw = () => {
    const pins = readList("cd.pins");
    box.hidden = pins.length === 0;
    page.render(box, <Pins pins={pins} />);
  };
  draw();
  signal.addEventListener("abort", onEvent(PINS_EVENT, draw));
  addEventListener(
    "storage",
    (e) => {
      if (e.key === "cd.pins") {
        draw();
      }
    },
    { signal },
  );
  box.addEventListener("click", followPinInFolder);
});

/** the Pinned heading and one link per pin */
function Pins({ pins }: { pins: string[] }) {
  if (pins.length === 0) {
    return null;
  }
  return (
    <>
      <div class="side-list__heading">{t("pins.title")}</div>
      {pins.map((pin) => pinLink(pin, pins))}
    </>
  );
}

/** a pin's link: a folder opens itself, a file its folder with the file selected */
function pinLink(pin: string, pins: string[]) {
  const isFolder = pin.endsWith("/");
  const name = segment(pin) || "/";
  const parentHint = twinLabel(pin, pins);
  const file = splitPath(pin);
  const href = isFolder ? pin : `${listingUrl(file.folder)}#f=${file.name}`;

  return (
    <a
      class={pin === window.CD.pathname ? "side-list__item on" : "side-list__item"}
      href={href}
      title={decodeSafely(pin)}
    >
      {isFolder ? (
        <svg class="i folder-icon" aria-hidden="true">
          <use href="#i-folder" />
        </svg>
      ) : (
        <span class="i" style={mask(iconOf(name))} aria-hidden="true" />
      )}
      <span class="side-list__text">
        {parentHint ? <span class="side-list__hint">{parentHint}</span> : null}
        {name}
      </span>
    </a>
  );
}

/** the last segment, or with fromEnd=2 the one above it, and so on */
function segment(path: string, fromEnd = 1) {
  const parts = path.replace(/\/$/, "").split("/");
  return decodeSafely(parts[parts.length - fromEnd] || "");
}

/** two pins of one name are told apart by the nearest folder above that differs, dimmed:
 *  /val/latest/ and /lor/latest/ read "val/latest" and "lor/latest"; el_gr.json under
 *  /tft/latest/cdragon/tft/ and /lol/pbe/cdragon/tft/ read "latest/…/" and "pbe/…/"; "" for a
 *  pin whose name is its own */
function twinLabel(pin: string, pins: string[]) {
  const sameName = pins.filter((other) => other !== pin && segment(other) === segment(pin));
  if (sameName.length === 0) {
    return "";
  }

  const depth = pin.replace(/\/$/, "").split("/").length;
  for (let fromEnd = 2; fromEnd < depth; fromEnd++) {
    if (sameName.every((other) => segment(other, fromEnd) !== segment(pin, fromEnd))) {
      return `${segment(pin, fromEnd)}/${fromEnd > 2 ? "…/" : ""}`;
    }
  }
  return `${segment(pin, 2)}/`;
}

/** the listing's mask icon (main.css --i-*) as an inline style: not worth a stylesheet for one
 *  rule */
function mask(iconName: string) {
  const maskValue = `var(--i-${iconName}) center/contain no-repeat`;
  return `background:currentColor;-webkit-mask:${maskValue};mask:${maskValue}`;
}

/** a file pin to this same listing: the hash changes but the page does not reload */
function followPinInFolder(e: MouseEvent) {
  const link = (e.target as Element).closest("a");
  if (!link) {
    return;
  }

  const url = new URL(link.href);
  // the folder's own view has no files to select
  const isSameFolder = url.pathname === location.pathname && window.CD.view === "";
  const isOtherFile = url.hash !== "" && url.hash !== location.hash;
  if (isSameFolder && isOtherFile) {
    e.preventDefault();
    location.hash = url.hash;
  }
}

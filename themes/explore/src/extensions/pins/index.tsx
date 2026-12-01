// Sidebar "Pinned" section. Pins are pathnames in localStorage cd.pins (folders end in "/"),
// toggled by the star in the details panel. Hook with the side extension: this extension owns its
// own <div id=pins>, appended to aside#side after #sidex (which the side extension renders into
// with Preact), so neither re-render touches the other. Re-renders on `cd:pins` and when another
// tab changes the list. A file pin opens its folder with the file selected (#f=<name>).
//
// mount() sets up, in order:
// 1. the #pins box, appended to aside#side;
// 2. draws it now, on cd:pins and when another tab changes cd.pins;
// 3. a click on a pin to this same folder only changes the hash.

import { render } from "preact";
import { t } from "../../core/i18n";
import { onEvent, PINS_EVENT } from "../../lib/events";
import { readList } from "../../lib/lists";
import { decodeSafely, iconOf } from "../../lib/rows";

// the listing's mask icons (main.css --i-*), inline: not worth a stylesheet for one rule
const mask = (iconName: string) => {
  const maskValue = `var(--i-${iconName}) center/contain no-repeat`;
  return `background:currentColor;-webkit-mask:${maskValue};mask:${maskValue}`;
};

// the last segment, or with i=2 the one above it
const segment = (path: string, fromEnd = 1) => {
  const parts = path.replace(/\/$/, "").split("/");
  return decodeSafely(parts[parts.length - fromEnd] || "");
};

/** the Pinned heading and one link per pin */
function Pins({ pins }: { pins: string[] }) {
  if (!pins.length) return null;
  // two pins of one name are told apart by the nearest folder above that differs, dimmed:
  // /val/latest/ and /lor/latest/ read "val/latest" and "lor/latest"; el_gr.json under
  // /tft/latest/cdragon/tft/ and /lol/pbe/cdragon/tft/ read "latest/…/" and "pbe/…/"
  const twinLabel = (pin: string) => {
    const sameName = pins.filter((other) => other !== pin && segment(other) === segment(pin));
    if (!sameName.length) return "";
    const depth = pin.replace(/\/$/, "").split("/").length;
    for (let k = 2; k < depth; k++)
      if (sameName.every((other) => segment(other, k) !== segment(pin, k)))
        return `${segment(pin, k)}/${k > 2 ? "…/" : ""}`;
    return `${segment(pin, 2)}/`;
  };
  return (
    <>
      <div class="side-list__heading">{t("pins.title")}</div>
      {pins.map((pin) => {
        const dir = pin.endsWith("/");
        const name = segment(pin) || "/";
        const parentHint = twinLabel(pin);
        const nameStart = pin.lastIndexOf("/") + 1;
        const href = dir ? pin : `${pin.slice(0, nameStart)}#f=${pin.slice(nameStart)}`;
        return (
          <a
            class={pin === location.pathname ? "side-list__item on" : "side-list__item"}
            href={href}
            title={decodeSafely(pin)}
          >
            {dir ? (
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
      })}
    </>
  );
}

/** the sidebar's Pinned section, kept in step with cd.pins */
export default function mount() {
  const side = document.getElementById("side");
  if (!side) return;
  const box = document.createElement("div");
  box.id = "pins";
  side.append(box);
  const draw = () => {
    const pins = readList("cd.pins");
    box.hidden = !pins.length;
    render(<Pins pins={pins} />, box);
  };
  draw();
  onEvent(PINS_EVENT, draw);
  addEventListener("storage", (e) => {
    if (e.key === "cd.pins") draw();
  });
  // a file pin to this same folder: the hash changes but the page does not reload
  box.addEventListener("click", (e) => {
    const link = (e.target as Element).closest("a");
    const url = link && new URL(link.href);
    if (url && url.pathname === location.pathname && url.hash && url.hash !== location.hash) {
      e.preventDefault();
      location.hash = url.hash;
    }
  });
}

// A strip with a picture of each skin. It scrolls sideways, and by itself only to the picked one.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { SkinOption } from "../lib/champion-skins";
import { smallPicture } from "../lib/small-picture";

/** what the strip needs of a skin */
type StripSkin = Pick<SkinOption, "number" | "name" | "tile">;

/** SkinStrip's props */
export interface SkinStripProps {
  skins: StripSkin[];
  /** the picked one */
  picked: StripSkin | undefined;
  /** the name of a skin that is only known by its number */
  numbered: (number: number) => string;
  onPick: (number: number) => void;
}

/** the skins' pictures; empty (and as high) until there are skins */
export const SkinStrip: FunctionComponent<SkinStripProps> = ({
  skins,
  picked,
  numbered,
  onPick,
}) => {
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => centerPicked(strip.current), [picked]);

  return (
    <div class="skin-strip" ref={strip}>
      {skins.map((option) => {
        const name = option.name || numbered(option.number);
        return (
          <button
            key={option.number}
            type="button"
            class={`skin-strip__option${option === picked ? " is-selected" : ""}`}
            aria-pressed={option === picked}
            aria-label={name}
            title={name}
            onClick={() => onPick(option.number)}
          >
            {option.tile ? (
              <img loading="lazy" src={smallPicture(option.tile, 160) || option.tile} alt="" />
            ) : (
              option.number
            )}
          </button>
        );
      })}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  SkinStrip.displayName = "SkinStrip";
}

/** scrolls the strip, and not the page, until its picked skin is in view */
function centerPicked(strip: HTMLElement | null) {
  const picked = strip?.querySelector<HTMLElement>(".is-selected");
  if (strip && picked) {
    const left = picked.offsetLeft - strip.offsetLeft;
    const isInView =
      left >= strip.scrollLeft && left + picked.offsetWidth <= strip.scrollLeft + strip.clientWidth;
    if (!isInView) {
      strip.scrollLeft = left - (strip.clientWidth - picked.offsetWidth) / 2;
    }
  }
}

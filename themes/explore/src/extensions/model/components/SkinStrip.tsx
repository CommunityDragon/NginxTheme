// The skins: a strip of their pictures, and the chromas of the picked one.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import type { Translate } from "../../../lib/dict";
import { langAttributeOf } from "../../../lib/localized";
import { findOption, type SkinOption } from "../state/skins";
import type { Viewer } from "../state/viewer";

/** SkinStrip's props */
export interface SkinStripProps {
  t: Translate;
  viewer: Viewer;
}

/** the chromas over the strip of skins */
export const SkinStrip: FunctionComponent<SkinStripProps> = ({ t, viewer }) => {
  const list = viewer.skins.value;
  const skins = list?.skins ?? [];
  const picked = findOption(list, viewer.skin.value);
  const strip = useRef<HTMLDivElement>(null);
  useEffect(() => centerPicked(strip.current), [picked]);

  return (
    <section class="model-skins" lang={list?.locale && langAttributeOf(list.locale)}>
      <div class="model-skins__header">
        <h3 class="model-view__label" lang={window.CD.lang}>
          {t("skins")} {skins.length > 0 && <span class="num">{skins.length}</span>}
        </h3>
        {picked && picked.chromas.length > 0 && <ChromaRow t={t} viewer={viewer} skin={picked} />}
      </div>
      <div class="model-skins__strip" ref={strip}>
        {skins.map((option) => {
          const name = option.name || t("skin", { n: option.number });
          return (
            <button
              key={option.number}
              type="button"
              class={`model-skins__option${option === picked ? " is-selected" : ""}`}
              aria-pressed={option === picked}
              aria-label={name}
              title={name}
              onClick={() => viewer.pick({ skin: option.number })}
            >
              {option.tile ? <img loading="lazy" src={option.tile} alt="" /> : option.number}
            </button>
          );
        })}
      </div>
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  SkinStrip.displayName = "SkinStrip";
}

/** a round swatch for the skin itself and for each of its chromas */
function ChromaRow({ t, viewer, skin }: SkinStripProps & { skin: SkinOption }) {
  const swatches = [
    { number: skin.number, name: skin.name, colors: [] as string[] },
    ...skin.chromas,
  ];
  return (
    <div class="model-skins__chromas" role="group" aria-label={t("chromas")}>
      {swatches.map(({ number, name, colors: [first = "var(--faint)", second = first] }) => (
        <button
          key={number}
          type="button"
          class={`model-skins__chroma${number === viewer.skin.value ? " is-selected" : ""}`}
          aria-pressed={number === viewer.skin.value}
          aria-label={name}
          title={name}
          style={{ background: `linear-gradient(135deg, ${first} 50%, ${second} 50%)` }}
          onClick={() => viewer.pick({ skin: number })}
        />
      ))}
    </div>
  );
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

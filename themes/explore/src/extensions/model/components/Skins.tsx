// The skins: a strip of their pictures, and the chromas of the picked one.
import type { FunctionComponent } from "preact";
import { SkinStrip } from "../../../components/SkinStrip";
import { findOption, type SkinOption } from "../../../lib/champion-skins";
import type { Translate } from "../../../lib/dict";
import { langAttributeOf } from "../../../lib/localized";
import type { Viewer } from "../state/viewer";

/** Skins's props */
export interface SkinsProps {
  t: Translate;
  viewer: Pick<Viewer, "skins" | "skin" | "pick">;
  /** what stands over them where nothing else says which one is picked: its name, and not that these are the skins */
  name?: string;
}

/** the chromas over the strip of skins */
export const Skins: FunctionComponent<SkinsProps> = ({ t, viewer, name }) => {
  const list = viewer.skins.value;
  const skins = list?.skins ?? [];
  const picked = findOption(list, viewer.skin.value);

  return (
    <section class="model-skins" lang={list?.locale && langAttributeOf(list.locale)}>
      <div class="model-skins__header">
        {name === undefined ? (
          <h3 class="model-view__label" lang={window.CD.lang}>
            {t("skins")} {skins.length > 0 && <span class="num">{skins.length}</span>}
          </h3>
        ) : (
          <span class="model-skins__name" title={name}>
            {name}
          </span>
        )}
        {picked && picked.chromas.length > 0 && <ChromaRow t={t} viewer={viewer} skin={picked} />}
      </div>
      <SkinStrip
        skins={skins}
        picked={picked}
        numbered={(number) => t("skin", { n: number })}
        onPick={(skin) => viewer.pick({ skin })}
      />
    </section>
  );
};

if (import.meta.env.MODE === "development") {
  Skins.displayName = "Skins";
}

/** a round swatch for the skin itself and for each of its chromas */
function ChromaRow({ t, viewer, skin }: Omit<SkinsProps, "name"> & { skin: SkinOption }) {
  const swatches = [
    { number: skin.number, name: skin.name, colors: [] as string[] },
    ...skin.chromas,
  ];
  return (
    <div class="model-skins__chromas" role="group" aria-label={t("chromas")}>
      {swatches.map(({ number, name, colors: [first = "var(--mark)", second = first] }) => (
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

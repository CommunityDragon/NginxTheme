// The card's skins: the picked one's name, rarity gem and number over a strip of their tiles. A
// pick goes into the hash (#103/103009), which sets the hero art.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { t } from "../../../../core/i18n";
import { gameDataRoot, lolGameDataUrl } from "../../../../lib/game-data";
import type { Champion } from "../../state/types";

export interface Props {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the champion shown */
  champion: Champion;
  /** the skin id in the hash (none or unknown: the first skin) */
  skin: number;
  /** the data's language when it is not the page's */
  lang?: string;
}

export const SkinPicker: FunctionComponent<Props> = ({ patch, champion, skin, lang }) => {
  const si = Math.max(
    0,
    champion.skins.findIndex((s) => s.id === skin),
  );
  const sk = champion.skins[si];
  const strip = useRef<HTMLDivElement>(null);
  // the picked skin scrolls into the strip sideways only: scrollIntoView also moved the page to it
  useEffect(() => {
    const s = strip.current;
    const o = s?.querySelector(".is-selected")?.getBoundingClientRect();
    const b = s?.getBoundingClientRect();
    if (s && o && b && (o.left < b.left || o.right > b.right))
      s.scrollLeft += o.left - b.left - (b.width - o.width) / 2;
  }, [si]);
  const rar = sk?.rarity?.replace(/^k/, "").toLowerCase();
  const gem =
    rar && rar !== "norarity" ? `${gameDataRoot(patch)}v1/rarity-gem-icons/${rar}.png` : "";
  return (
    <>
      <div class="skin-picker__header">
        <span class="skin-picker__name" lang={lang}>
          {sk?.name}
        </span>
        {gem && (
          <img
            src={gem}
            alt=""
            onError={(e) => {
              (e.currentTarget as HTMLElement).hidden = true;
            }}
          />
        )}
        <span class="skin-picker__count num">
          {t("champion.skins", { n: si + 1, total: champion.skins.length })}
        </span>
      </div>
      <div class="skin-picker__strip" role="listbox" ref={strip}>
        {champion.skins.map((s) => (
          <button
            type="button"
            role="option"
            aria-selected={s === sk}
            class={`skin-picker__option${s === sk ? " is-selected" : ""}`}
            title={s.name}
            aria-label={s.name}
            onClick={() => {
              history.replaceState(null, "", `#${champion.id}/${s.id}`);
              dispatchEvent(new HashChangeEvent("hashchange"));
            }}
          >
            <img loading="lazy" src={lolGameDataUrl(patch, s.tilePath)} alt="" />
          </button>
        ))}
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") SkinPicker.displayName = "SkinPicker";

// The card's skins: the picked one's name, rarity gem and number over a strip of their tiles. A
// pick goes into the hash (#103/103009), which sets the hero art.
import type { FunctionComponent } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { t } from "../../../api";
import { Icon } from "../../../components/Icon";
import { gameDataRoot, patchOrLatest, smallClientPicture } from "../../../lib/game-data";
import { hasSkinModels, skinPageOf } from "../../../lib/skins";
import type { Champion, Skin } from "../state/types";

/** SkinPicker's props */
export interface SkinPickerProps {
  /** the page's patch ("" outside one) */
  patch: string;
  /** the champion shown */
  champion: Champion;
  /** the skin id in the hash (none or unknown: the first skin) */
  skin: number;
  /** the data's language when it is not the page's */
  lang?: string;
}

/** the picked skin's name, gem and number, over the strip of skins */
export const SkinPicker: FunctionComponent<SkinPickerProps> = ({ patch, champion, skin, lang }) => {
  const selectedIndex = Math.max(
    0,
    champion.skins.findIndex((candidate) => candidate.id === skin),
  );
  const selectedSkin = champion.skins[selectedIndex];
  const strip = useRef<HTMLDivElement>(null);
  // the picked skin scrolls into the strip sideways only: scrollIntoView also moved the page to it
  useEffect(() => {
    centerPicked(strip.current);
  }, [selectedIndex]);

  return (
    <>
      <SkinHeader
        patch={patch}
        champion={champion}
        skin={selectedSkin}
        number={selectedIndex + 1}
        total={champion.skins.length}
        lang={lang}
      />
      <div class="skin-picker__strip" role="listbox" ref={strip}>
        {champion.skins.map((option) => (
          <button
            type="button"
            role="option"
            aria-selected={option === selectedSkin}
            class={`skin-picker__option${option === selectedSkin ? " is-selected" : ""}`}
            title={option.name}
            aria-label={option.name}
            onClick={() => {
              history.replaceState(null, "", `#${champion.id}/${option.id}`);
              dispatchEvent(new HashChangeEvent("hashchange"));
            }}
          >
            <img loading="lazy" src={smallClientPicture(patch, option.tilePath, 160)} alt="" />
          </button>
        ))}
      </div>
    </>
  );
};

if (import.meta.env.MODE === "development") {
  SkinPicker.displayName = "SkinPicker";
}

/** scrolls the strip sideways to center its picked skin, when that is not fully in view */
function centerPicked(stripElement: HTMLDivElement | null) {
  const pickedRect = stripElement?.querySelector(".is-selected")?.getBoundingClientRect();
  const stripRect = stripElement?.getBoundingClientRect();
  if (!stripElement || !pickedRect || !stripRect) {
    return;
  }
  const isCutOff = pickedRect.left < stripRect.left || pickedRect.right > stripRect.right;
  if (isCutOff) {
    stripElement.scrollLeft +=
      pickedRect.left - stripRect.left - (stripRect.width - pickedRect.width) / 2;
  }
}

/** SkinHeader's props */
interface SkinHeaderProps {
  patch: string;
  champion: Champion;
  /** the picked skin (none for a champion without skins) */
  skin: Skin | undefined;
  /** its place in the strip, from 1 */
  number: number;
  /** how many skins the strip holds */
  total: number;
  lang?: string;
}

/** the page with the skin in 3D (extensions/model) */
const modelUrl = (patch: string, { alias }: Champion, skin: Skin) =>
  `/${patchOrLatest(patch)}/game/data/characters/${alias.toLowerCase()}/?view=model#skin=${skin.id % 1000}`;

/** the picked skin's name, rarity gem, "n of total", its page and its 3D model */
function SkinHeader({ patch, champion, skin, number, total, lang }: SkinHeaderProps) {
  const page = skin && skinPageOf(patchOrLatest(patch), skin.id);
  const rarity = skin?.rarity?.replace(/^k/, "").toLowerCase();
  const gem =
    rarity && rarity !== "norarity"
      ? `${gameDataRoot(patch)}v1/rarity-gem-icons/${rarity}.png`
      : "";
  return (
    <div class="skin-picker__header">
      <span class="skin-picker__name" lang={lang}>
        {skin?.name}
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
      <span class="skin-picker__count num">{t("champion.skins", { n: number, total })}</span>
      {page && (
        <a class="chip skin-picker__chip" href={page}>
          <Icon name="shirt" class="sm" />
          {t("champion.skin")}
        </a>
      )}
      {skin && hasSkinModels(patchOrLatest(patch)) && (
        <a
          class="chip skin-picker__chip skin-picker__model"
          title={t("details.model")}
          href={modelUrl(patch, champion, skin)}
        >
          <Icon name="cube" class="sm" />
          {t("champion.model")}
        </a>
      )}
    </div>
  );
}

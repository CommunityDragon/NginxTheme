// The button in the row over a view's lists that offers all pictures of one kind as a zip. Its styles
// are in styles/picture-menu.css.
import type { FunctionComponent } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { patchRoot, t } from "../api";
import { closeOutside } from "../lib/close-outside";
import { createZipSizes, type PictureGroup, pictureZip } from "../lib/picture-zips";
import { sizeText } from "../lib/rows";
import { Icon } from "./Icon";

/** PictureMenu's props */
export interface PictureMenuProps {
  groups: PictureGroup[];
  /** Riot's code of the language that the names in the zip's list are in */
  locale: string;
}

/** the sizes come one after the other once it is open; a zip can be picked before */
export const PictureMenu: FunctionComponent<PictureMenuProps> = ({ groups, locale }) => {
  const [isOpen, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const folder = patchRoot(window.CD);
  const files = useMemo(() => createZipSizes(folder), [folder]);
  useEffect(() => files.stop, [files]);
  useEffect(() => (isOpen ? closeOutside(box.current, () => setOpen(false)) : undefined), [isOpen]);

  const label = t("pictures.hint");
  return (
    <div class="picture-menu" ref={box}>
      <button
        type="button"
        class="chip picture-menu__button"
        title={label}
        aria-label={label}
        aria-expanded={isOpen}
        onClick={() => {
          setOpen(!isOpen);
          files.load(groups.flatMap(({ zips }) => Object.keys(zips)));
        }}
      >
        <Icon name="download" class="sm" />
        <span>{t("pictures.button")}</span>
      </button>
      {isOpen && (
        <div class="picture-menu__list">
          {groups.map(({ title, zips }) => (
            <div key={title} class="picture-menu__group">
              {Object.keys(zips).length > 1 && <h3>{title}</h3>}
              {Object.entries(zips).map(([zip, word]) => (
                <Row
                  key={zip}
                  name={Object.keys(zips).length > 1 ? t(`pictures.${word}`) : title}
                  size={files.sizes.value[zip]}
                  href={pictureZip(folder, zip, locale)}
                  onPick={() => setOpen(false)}
                />
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  PictureMenu.displayName = "PictureMenu";
}

interface RowProps {
  name: string;
  /** 0 when the version has no such pictures */
  size: number | undefined;
  href: string;
  onPick: () => void;
}

/** as wide and high before the size is known */
function Row({ name, size, href, onPick }: RowProps) {
  if (size === 0) {
    return (
      <span class="picture-menu__row is-missing" title={t("pictures.missing")}>
        {name}
        <small>–</small>
      </span>
    );
  }
  return (
    <a class="picture-menu__row" href={href} download onClick={onPick}>
      {name}
      <small class="num">{size ? window.CD.formatSize(sizeText(size)) : ""}</small>
    </a>
  );
}

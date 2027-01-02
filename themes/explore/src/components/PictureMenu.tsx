// The button in the row over a view's lists that offers all pictures of one kind as a zip. Its styles
// are in styles/picture-menu.css.
import type { FunctionComponent } from "preact";
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { patchRoot, t } from "../api";
import { closeOutside } from "../lib/close-outside";
import {
  createZipSizes,
  type PictureGroup,
  pictureZip,
  type ShownPictures,
  sizeKey,
} from "../lib/picture-zips";
import { sizeText } from "../lib/rows";
import { Icon } from "./Icon";

/** PictureMenu's props */
export interface PictureMenuProps {
  /** all of a kind; none on the page of one thing */
  groups?: PictureGroup[];
  /** what the list is narrowed down to, or the thing whose page it is: those pictures come first */
  shown?: ShownPictures;
  /** Riot's code of the language that the names in the zip's list are in */
  locale: string;
}

/** the sizes come one after the other once it is open; a zip can be picked before */
export const PictureMenu: FunctionComponent<PictureMenuProps> = (props) => {
  const { groups = [], shown, locale } = props;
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
        class="chip icon-chip picture-menu__button"
        title={label}
        aria-label={label}
        aria-expanded={isOpen}
        onClick={() => {
          setOpen(!isOpen);
          if (shown) {
            files.load(Object.keys(shown.zips), shown.ids);
          }
          files.load(groups.flatMap(({ zips }) => Object.keys(zips)));
        }}
      >
        <Icon name="download" class="sm icon-chip__icon" />
        <span>{t("pictures.button")}</span>
      </button>
      {isOpen && (
        <div class="picture-menu__list">
          {shown && (
            <div class="picture-menu__group">
              {groups.length > 0 && <h3>{t("pictures.shown", { n: shown.count })}</h3>}
              {rowsOf(shown.zips, shown.ids)}
            </div>
          )}
          {groups.map(({ title, zips }) => (
            <div key={title} class="picture-menu__group">
              {Object.keys(zips).length > 1 && <h3>{title}</h3>}
              {rowsOf(zips, undefined, title)}
            </div>
          ))}
        </div>
      )}
    </div>
  );

  /** the zips of a thing; an only one has the thing's name, where that is not said over it */
  function rowsOf(zips: PictureGroup["zips"], ids?: string, title?: string) {
    const all = Object.entries(zips);
    return all.map(([zip, word]) => (
      <Row
        key={zip}
        name={title && all.length === 1 ? title : t(`pictures.${word}`)}
        size={files.sizes.value[sizeKey(zip, ids)]}
        href={pictureZip(folder, zip, locale, ids)}
        onPick={() => setOpen(false)}
      />
    ));
  }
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
    <a class="picture-menu__row" href={href} download="" onClick={onPick}>
      {name}
      <small class="num">{size ? window.CD.formatSize(sizeText(size)) : ""}</small>
    </a>
  );
}

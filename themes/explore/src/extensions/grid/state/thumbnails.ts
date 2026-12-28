// Card pictures: an image file is its own thumbnail; a champion's skins folder shows each skin's
// splash tile, each chroma's picture, and their names.
import type { Route } from "../../../api";
import { championSkins, findSkin, type SkinList } from "../../../lib/champion-skins";
import { kindOf, type Row } from "../../../lib/rows";
import { smallPicture } from "../../../lib/small-picture";

/** the cards' pictures in this folder: of(row), failed(src), and the skins once load() has them */
export function thumbnails(route: Route) {
  const champion = /characters\/([^/]+)\/skins\/$/.exec(route.prefix)?.[1];
  let skins: SkinList | undefined;
  // the small picture that failed gives way to the file itself, that one to the icon
  const failedPictures = new Set<string>();

  return {
    /** a row's picture, "" for its icon */
    of(row: Row) {
      const url = row.dir ? (skinOf(row, skins)?.tile ?? "") : pictureUrl(row);
      return [smallPicture(url, 320), url].find((src) => !failedPictures.has(src)) ?? "";
    },
    /** a skin folder's skin, "" for the rest */
    skinName: (row: Row) => skinOf(row, skins)?.name ?? "",
    /** a picture failed to load */
    failed(src: string) {
      failedPictures.add(src);
    },
    /** in a champion's skins folder: asks for the skins, `found` runs when they are there */
    load(found: () => void) {
      if (!champion) {
        return;
      }
      championSkins(route.patch, champion)
        .then((list) => {
          skins = list;
          if (list) {
            found();
          }
        })
        .catch(() => {});
    },
  };
}

/** an image file's address on this site, without the edition's folder; "" for any other file */
const pictureUrl = (row: Row) =>
  kindOf(row.name) === "image"
    ? new URL(row.href, location.href).pathname.slice(window.CD.base.length)
    : "";

/** the skin or chroma a folder ("base", "skin12") belongs to */
function skinOf(row: Row, skins: SkinList | undefined) {
  const match = row.dir ? /^(?:base|skin(\d+))$/.exec(row.name) : null;
  return match ? findSkin(skins, Number(match[1] ?? 0)) : undefined;
}

// What of the scope row fits (../components/ScopeBar.tsx draws it).
//
// The row: the patch, "This folder" with its path, "Whole patch". The path shows the most last
// folders that fit with "…/" before them, never part of a name, and goes when not even "…/ahri/"
// fits; when the two buttons don't fit beside the patch the patch goes as well, so a button's own
// label is never cut ("Dieser Ordner", "Αυτός ο φάκελος" on a 320px phone). Worked out from the
// texts' widths, not from the row as drawn, so taking a part away never changes the answer (and
// layout sizes, not boxes: the opening animation scales the dialog).
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { canvasContext, textWidth } from "./measure";
import type { PaletteState } from "./use-palette";

/** the folder path's element, the label that fits in it ("" = none) and whether the patch goes */
export function useScopeFit(palette: PaletteState, patch: string) {
  const { tr: translate, prefix } = palette;
  const pathRef = useRef<HTMLSpanElement>(null);
  const [pathLabel, setPathLabel] = useState(prefix);
  const [patchHidden, setPatchHidden] = useState(false);

  useLayoutEffect(() => {
    const pathElement = pathRef.current;
    const folderButton = pathElement?.parentElement;
    const row = folderButton?.parentElement;
    const patchLabel = row?.firstElementChild as HTMLElement | null | undefined;
    const wholePatchButton = row?.lastElementChild as HTMLElement | null | undefined;
    const context = canvasContext();
    if (!pathElement || !folderButton || !row || !patchLabel || !wholePatchButton || !context) {
      return;
    }

    const previousFont = context.font;
    const pixels = (value: string) => parseFloat(value) || 0;
    /** a text's width in an element's font, with the element's padding and margins */
    const widthOf = (element: HTMLElement, text: string, withSpacing = true) => {
      const style = getComputedStyle(element);
      context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      const width = Math.ceil(textWidth(text));
      return withSpacing
        ? width +
            pixels(style.paddingLeft) +
            pixels(style.paddingRight) +
            pixels(style.marginLeft) +
            pixels(style.marginRight)
        : width;
    };

    const rowStyle = getComputedStyle(row);
    const gap = pixels(rowStyle.columnGap);
    const free = row.clientWidth - pixels(rowStyle.paddingLeft) - pixels(rowStyle.paddingRight);
    const buttonsWidth =
      widthOf(folderButton, translate("palette.folder")) + gap + wholePatchButton.offsetWidth;
    const patchWidth = widthOf(patchLabel, patch) + gap;
    const hidePatch = buttonsWidth + patchWidth > free;
    const room =
      free -
      buttonsWidth -
      (hidePatch ? 0 : patchWidth) -
      pixels(getComputedStyle(folderButton).columnGap) -
      1;

    const folders = prefix.slice(0, -1).split("/");
    let label = prefix;
    for (let k = folders.length - 1; k > 0 && widthOf(pathElement, label, false) > room; k--) {
      label = `…/${folders.slice(-k).join("/")}/`;
    }
    if (widthOf(pathElement, label, false) > room) {
      label = "";
    }

    context.font = previousFont;
    if (label !== pathLabel) {
      setPathLabel(label);
    }
    if (hidePatch !== patchHidden) {
      setPatchHidden(hidePatch);
    }
  });

  return { pathRef, pathLabel, patchHidden };
}

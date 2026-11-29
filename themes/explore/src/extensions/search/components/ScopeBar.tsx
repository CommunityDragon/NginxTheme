import "./ScopeBar.css";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { canvas, tw } from "../state/measure.ts";
import type { PaletteState } from "../state/usePalette.ts";

/** Where the search looks: always the patch, and in a folder a choice of that folder or all of it.
 *
 *  The row: the patch, "This folder" with its path, "Whole patch". The path shows the most last
 *  folders that fit with "…/" before them, never part of a name, and goes when not even "…/ahri/"
 *  fits; when the two buttons don't fit beside the patch the patch goes as well, so a button's own
 *  label is never cut ("Dieser Ordner", "Αυτός ο φάκελος" on a 320px phone). Worked out from the
 *  texts' widths, not from the row as drawn, so taking a part away never changes the answer (and
 *  layout sizes, not boxes: the opening animation scales the dialog). */
export function ScopeBar({ p, patch }: { p: PaletteState; patch: string }) {
  const { tr, prefix, sc } = p;
  const fdRef = useRef<HTMLSpanElement>(null);
  const [fdLab, setFdLab] = useState(prefix);
  const [ptOff, setPtOff] = useState(false);
  useLayoutEffect(() => {
    const fd = fdRef.current;
    const sd = fd?.parentElement;
    const row = sd?.parentElement;
    const pt = row?.firstElementChild as HTMLElement | null | undefined;
    const last = row?.lastElementChild as HTMLElement | null | undefined;
    const cx = canvas();
    if (!fd || !sd || !row || !pt || !last || !cx) return;
    const was = cx.font;
    const px = (v: string) => parseFloat(v) || 0;
    /** a text's width in an element's font, with the element's padding and margins */
    const wid = (el: HTMLElement, text: string, box = true) => {
      const s = getComputedStyle(el);
      cx.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
      const w = Math.ceil(tw(text));
      return box
        ? w +
            px(s.paddingLeft) +
            px(s.paddingRight) +
            px(s.marginLeft) +
            px(s.marginRight)
        : w;
    };
    const ss = getComputedStyle(row);
    const gap = px(ss.columnGap);
    const free = row.clientWidth - px(ss.paddingLeft) - px(ss.paddingRight);
    const btns = wid(sd, tr("palette.folder")) + gap + last.offsetWidth;
    const ptW = wid(pt, patch) + gap;
    const off = btns + ptW > free;
    const room =
      free - btns - (off ? 0 : ptW) - px(getComputedStyle(sd).columnGap) - 1;
    const segs = prefix.slice(0, -1).split("/");
    let lab = prefix;
    for (let k = segs.length - 1; k > 0 && wid(fd, lab, false) > room; k--)
      lab = `…/${segs.slice(-k).join("/")}/`;
    if (wid(fd, lab, false) > room) lab = "";
    cx.font = was;
    if (lab !== fdLab) setFdLab(lab);
    if (off !== ptOff) setPtOff(off);
  });
  return (
    <div
      class="cds-sc"
      role="group"
      aria-label={tr("search.in", { scope: patch })}
    >
      <span
        class={prefix && ptOff ? "cds-pt cds-off" : "cds-pt"}
        aria-hidden="true"
      >
        {patch}
      </span>
      {prefix
        ? [
            <button
              type="button"
              key="d"
              class="cds-sd"
              aria-pressed={!!sc}
              title={`/${patch}/${prefix}`}
              onClick={() => p.pickScope("dir")}
            >
              {tr("palette.folder")}
              {/* its path, or as many of its last folders as fit ("…/ahri/"); read out in full */}
              <span ref={fdRef} class={fdLab ? "cds-fd" : "cds-fd cds-z"}>
                {fdLab === prefix
                  ? prefix
                  : [
                      <span key="v" aria-hidden="true">
                        {fdLab}
                      </span>,
                      <span key="s" class="cds-sr">
                        {prefix}
                      </span>,
                    ]}
              </span>
            </button>,
            <button
              type="button"
              key="a"
              aria-pressed={!sc}
              onClick={() => p.pickScope("all")}
            >
              {tr("palette.patch")}
            </button>,
          ]
        : null}
    </div>
  );
}

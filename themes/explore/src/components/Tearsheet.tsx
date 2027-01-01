// A sheet that comes up from below over the page, which stays where it was: a thing of a list, the filters of
// one, a game's versions. Its styles are in styles/tearsheet.css. Who opens it says so with lib/view-pages
// (slideTo "up" and "down"), which moves it.
import type { ComponentChildren, FunctionComponent } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { t } from "../api";
import { lockPage } from "../lib/page-lock";
import { createSheetDrag } from "../lib/sheet-drag";
import { raise } from "../lib/sheet-motion";
import { Icon } from "./Icon";

/** Tearsheet's props */
export interface TearsheetProps {
  /** what it is, read out */
  label: string;
  isOpen: boolean;
  /** Escape, the cross, a press beside it or a pull down */
  onClose: () => void;
  /** "wide" for a page of its own, as high as the window; "short" for what takes half of one; "narrow" for a few
   *  choices, as high as they are */
  size?: "wide" | "short" | "narrow";
  /** in the bar beside the cross */
  bar?: ComponentChildren;
  /** beside what it is about, on a wide window */
  panel?: ComponentChildren;
  /** under it, always in sight */
  footer?: ComponentChildren;
  children?: ComponentChildren;
}

/** the part that scrolls has the class tearsheet__body */
export const Tearsheet: FunctionComponent<TearsheetProps> = (props) => {
  const { label, isOpen, onClose, size = "wide", bar, panel, footer, children } = props;
  const dialog = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  useLayoutEffect(() => {
    const sheet = dialog.current;
    if (!isOpen || !sheet) {
      return;
    }
    sheet.showModal();
    raise(sheet);
    sheet.focus({ preventScroll: true });
    lockPage(sheet, true);
    return () => {
      lockPage(sheet, false);
      sheet.close();
    };
  }, [isOpen]);
  useLayoutEffect(() => {
    const drag = new AbortController();
    if (dialog.current) {
      createSheetDrag(dialog.current, () => close.current(), drag.signal);
    }
    return () => drag.abort();
  }, []);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: a press beside the sheet; Escape and the cross close it for keyboards
    <dialog
      ref={dialog}
      class={`tearsheet tearsheet--${size}`}
      aria-label={label}
      tabIndex={-1}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => event.target === dialog.current && onClose()}
    >
      {isOpen && (
        <>
          <div class="tearsheet__bar">
            {bar ?? <h2>{label}</h2>}
            <button
              type="button"
              class="iconbtn tearsheet__close"
              aria-label={t("sheet.close")}
              onClick={() => onClose()}
            >
              <Icon name="x" />
            </button>
          </div>
          <div class={panel ? "tearsheet__middle has-panel" : "tearsheet__middle"}>
            {panel && <div class="tearsheet__panel">{panel}</div>}
            <div class="tearsheet__body">{children}</div>
          </div>
          {footer && <div class="tearsheet__footer">{footer}</div>}
        </>
      )}
    </dialog>
  );
};

if (import.meta.env.MODE === "development") {
  Tearsheet.displayName = "Tearsheet";
}

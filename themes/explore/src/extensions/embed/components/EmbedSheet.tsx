// The sheet: a dialog, on a phone one from below. What is picked in it starts anew each time it opens.
import type { ReadonlySignal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { useLayoutEffect, useMemo, useRef } from "preact/hooks";
import { t as siteText } from "../../../api";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { createFrame } from "../state/frame";
import { CodeLine } from "./CodeLine";
import { FrameOptions } from "./FrameOptions";
import { FramePreview } from "./FramePreview";

/** EmbedSheet's props */
export interface EmbedSheetProps {
  t: Translate;
  /** the name of what shows; undefined while the sheet is closed */
  shown: ReadonlySignal<string | undefined>;
  close(): void;
}

/** Escape, Back and a press beside it close it */
export const EmbedSheet: FunctionComponent<EmbedSheetProps> = ({ t, shown, close }) => {
  const dialog = useRef<HTMLDialogElement>(null);
  const { value: name } = shown;
  const isOpen = name !== undefined;

  useLayoutEffect(() => {
    if (isOpen) {
      dialog.current?.showModal();
    } else {
      dialog.current?.close();
    }
  }, [isOpen]);

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: a press beside the dialog; Esc and a button in it close it for keyboards
    <dialog
      ref={dialog}
      class="embed-sheet glass"
      aria-labelledby="embedSheetTitle"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === dialog.current && close()}
    >
      {isOpen && (
        <div class="embed-sheet__inside">
          <header class="embed-sheet__header">
            <h2 id="embedSheetTitle">{siteText("tools.embed")}</h2>
            <span class="embed-sheet__name">{name}</span>
            <button type="button" class="iconbtn" aria-label={t("close")} onClick={close}>
              <Icon name="x" />
            </button>
          </header>
          <Inside t={t} name={name} />
        </div>
      )}
    </dialog>
  );
};

if (import.meta.env.MODE === "development") {
  EmbedSheet.displayName = "EmbedSheet";
}

function Inside({ t, name }: { t: Translate; name: string }) {
  const frame = useMemo(() => createFrame(name), [name]);
  return (
    <div class="embed-sheet__body">
      <p class="embed-sheet__about">{t("about")}</p>
      <FramePreview t={t} frame={frame} />
      <FrameOptions t={t} frame={frame} />
      <CodeLine t={t} frame={frame} />
    </div>
  );
}

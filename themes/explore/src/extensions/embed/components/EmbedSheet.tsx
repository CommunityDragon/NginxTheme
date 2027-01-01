// The sheet for the line of HTML. What is picked in it starts anew each time it opens.
import type { ReadonlySignal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { useMemo } from "preact/hooks";
import { t as siteText } from "../../../api";
import { Tearsheet } from "../../../components/Tearsheet";
import type { Translate } from "../../../lib/dict";
import type { SheetSwitch } from "../../../lib/sheet-switch";
import { createFrame } from "../state/frame";
import { CodeLine } from "./CodeLine";
import { FrameOptions } from "./FrameOptions";
import { FramePreview } from "./FramePreview";

/** EmbedSheet's props */
export interface EmbedSheetProps {
  t: Translate;
  /** the name of what shows */
  shown: ReadonlySignal<string>;
  sheet: SheetSwitch;
}

/** for what the page under it shows */
export const EmbedSheet: FunctionComponent<EmbedSheetProps> = ({ t, shown, sheet }) => (
  <Tearsheet
    label={siteText("tools.embed")}
    size="short"
    isOpen={sheet.isOpen.value}
    onClose={sheet.close}
    bar={
      <>
        <h2>{siteText("tools.embed")}</h2>
        <span class="embed-sheet__name">{shown.value}</span>
      </>
    }
  >
    <Inside t={t} name={shown.value} />
  </Tearsheet>
);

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

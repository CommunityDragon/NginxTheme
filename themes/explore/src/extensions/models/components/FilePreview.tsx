// The model of a file in the details panel: the stage in small, its name, and the colours to pick from.
import type { ReadonlySignal } from "@preact/signals";
import type { FunctionComponent } from "preact";
import { PreviewStage } from "../../../components/PreviewStage";
import type { Translate } from "../../../lib/dict";
import { nameOf } from "../state/files";
import type { PreviewState } from "../state/preview";
import { ColourRow } from "./ColourRow";

/** FilePreview's props */
export interface FilePreviewProps {
  t: Translate;
  state: PreviewState;
  isSeen: ReadonlySignal<boolean>;
}

/** the name has its place before it is known */
export const FilePreview: FunctionComponent<FilePreviewProps> = ({ t, state, isSeen }) => {
  const { player, unit, form, hasColours, retry } = state;
  const { name = "", lang, forms = [] } = unit.value ?? {};
  const isOther = form.value && form.value !== forms[0];

  return (
    <PreviewStage
      t={t}
      player={player}
      name={name || state.name.value}
      isSeen={isSeen}
      onRetry={retry}
    >
      <p class="preview-stage__name" lang={lang} title={name}>
        {name}
        {isOther && (
          <span lang={form.value.lang ?? window.CD.lang}> · {nameOf(t, form.value)}</span>
        )}
      </p>
      <ColourRow t={t} state={state} isExpected={hasColours.value} />
    </PreviewStage>
  );
};

if (import.meta.env.MODE === "development") {
  FilePreview.displayName = "FilePreview";
}

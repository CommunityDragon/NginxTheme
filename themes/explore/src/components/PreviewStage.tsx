// A model in small, for the preview in the details panel (definePreview): its stage with play and pause on it, and under
// that what can be picked. All of it is as high as the panel keeps free for it, whatever it has. It stands still while
// nobody sees it, and without a graphics card until somebody points at it: a list of files must not feel it.
import { type ReadonlySignal, useSignal, useSignalEffect } from "@preact/signals";
import type { ComponentChildren, FunctionComponent } from "preact";
import { ModelStage, type ModelStageProps } from "./ModelStage";
import { PlayToggle } from "./PlayerBar";

/** PreviewStage's props */
export interface PreviewStageProps extends ModelStageProps {
  isSeen: ReadonlySignal<boolean>;
  children?: ComponentChildren;
}

/** the stage and what is under it */
export const PreviewStage: FunctionComponent<PreviewStageProps> = (props) => {
  const { isSeen, children, ...stage } = props;
  const { t, player } = stage;
  const isPointedAt = useSignal(false);
  useSignalEffect(() => {
    player.rest(!isSeen.value || (player.isSoftware.value && !isPointedAt.value));
  });

  return (
    <div class="preview-stage">
      <div
        class="preview-stage__main"
        onPointerEnter={() => {
          isPointedAt.value = true;
        }}
        onPointerLeave={() => {
          isPointedAt.value = false;
        }}
      >
        <ModelStage {...stage} />
        <PlayToggle t={t} player={player} />
      </div>
      {children}
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  PreviewStage.displayName = "PreviewStage";
}

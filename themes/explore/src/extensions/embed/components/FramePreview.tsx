// The frame as it will be on the other page. It is a second 3D view beside the one under the sheet, so a phone only
// gets it when somebody asks for it.
import type { FunctionComponent } from "preact";
import { useState } from "preact/hooks";
import { Icon } from "../../../components/Icon";
import type { Translate } from "../../../lib/dict";
import { isLikePhone } from "../../../lib/viewer/device";
import type { FrameState } from "../state/frame";

/** FramePreview's props */
export interface FramePreviewProps {
  t: Translate;
  frame: FrameState;
}

/** its place is as high for every shape */
export const FramePreview: FunctionComponent<FramePreviewProps> = ({ t, frame }) => {
  const [isAsked, setAsked] = useState(!isLikePhone());
  const { width, height } = frame.size.value;
  const { value: address } = frame.preview;
  return (
    <div class="embed-preview">
      <div
        class={`embed-preview__frame${frame.ground.value === "transparent" ? " is-clear" : ""}`}
        style={{ "--shape": width / height }}
      >
        {isAsked ? (
          // another address is another page, and no step of this one's history
          <iframe key={address} src={address} title={t("preview")} allowFullScreen />
        ) : (
          <button type="button" class="btn" onClick={() => setAsked(true)}>
            <Icon name="cube" class="sm" />
            {t("showPreview")}
          </button>
        )}
      </div>
    </div>
  );
};

if (import.meta.env.MODE === "development") {
  FramePreview.displayName = "FramePreview";
}
